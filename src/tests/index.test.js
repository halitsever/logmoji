const { execFileSync } = require("child_process");
const path = require("path");
const createLogger = require("../index");
const ConfigClass = require("../config.class");

const COLOR_ENV = ["FORCE_COLOR", "NO_COLOR"];
const savedEnv = {};

// Color depends on the environment and on whether the stream is a terminal, so each test starts from a known state.
beforeEach(() => {
  COLOR_ENV.forEach((key) => {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  });
});

afterEach(() => {
  COLOR_ENV.forEach((key) => {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  });
});

const setTTY = (stream, value) => Object.defineProperty(stream, "isTTY", { value, configurable: true, writable: true });

describe("createLogger factory", () => {
  it("returns all 11 log method functions", () => {
    const logger = createLogger({ timestamp: true });
    const levels = ["success", "fail", "warn", "error", "info", "log", "alert", "crit", "warning", "debug", "silly"];
    levels.forEach((level) => expect(typeof logger[level]).toBe("function"));
  });

  it("returns a createContext function", () => {
    const logger = createLogger({});
    expect(typeof logger.createContext).toBe("function");
  });
});

describe("isLoggingDisabled (LOGMOJI_DISABLE)", () => {
  afterEach(() => {
    delete process.env.LOGMOJI_DISABLE;
  });

  it("suppresses all output when LOGMOJI_DISABLE=true", () => {
    process.env.LOGMOJI_DISABLE = "true";
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("should be hidden");

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("does not suppress when LOGMOJI_DISABLE is unset", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("should appear");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("does not suppress when LOGMOJI_DISABLE=false (old bug regression)", () => {
    process.env.LOGMOJI_DISABLE = "false";
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("should appear");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("timestamp and dateFormat", () => {
  it("omits timestamp when timestamp is false", () => {
    const logger = createLogger({ timestamp: false });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    // ANSI codes like \x1b[0m contain "[" too — check that no date-like bracket (4+ digits) is present
    expect(spy).toHaveBeenCalledWith(expect.not.stringMatching(/\[\d{4,}/));
    spy.mockRestore();
  });

  it("includes ISO timestamp when dateFormat is iso", () => {
    const logger = createLogger({ timestamp: true, dateFormat: "iso" });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    // ISO format: 2024-01-15T10:30:00.000Z
    expect(spy).toHaveBeenCalledWith(expect.stringMatching(/\[\d{4}-\d{2}-\d{2}T/));
    spy.mockRestore();
  });

  it("includes locale timestamp when dateFormat is locale", () => {
    const logger = createLogger({ timestamp: true, dateFormat: "locale" });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("["));
    spy.mockRestore();
  });

  it("includes unix timestamp when dateFormat is unix", () => {
    const logger = createLogger({ timestamp: true, dateFormat: "unix" });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    // Unix time in seconds: [1705312200]
    const seconds = Number(spy.mock.calls[0][0].match(/\[(\d+)\]/)[1]);
    expect(Math.abs(seconds - Date.now() / 1000)).toBeLessThan(5);
    spy.mockRestore();
  });

  it("defaults to iso format when dateFormat is not specified", () => {
    const logger = createLogger({ timestamp: true });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringMatching(/\[\d{4}-\d{2}-\d{2}T/));
    spy.mockRestore();
  });
});

describe("disablePrefixText", () => {
  it("includes level label when disablePrefixText is false", () => {
    const logger = createLogger({ disablePrefixText: false });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("Info:"));
    spy.mockRestore();
  });

  it("omits level label when disablePrefixText is true", () => {
    const logger = createLogger({ disablePrefixText: true });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.not.stringContaining("Info:"));
    spy.mockRestore();
  });
});

describe("minLevel filtering", () => {
  it("logs everything when minLevel is not set", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.silly("msg");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("suppresses levels below minLevel", () => {
    const logger = createLogger({ minLevel: "info" });
    const sillySpy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.silly("should be hidden");
    logger.debug("should be hidden");

    expect(sillySpy).not.toHaveBeenCalled();
    sillySpy.mockRestore();
  });

  it("allows levels at and above minLevel", () => {
    const logger = createLogger({ minLevel: "info" });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("visible");
    logger.success("visible");

    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("logs everything when minLevel is an unknown string (graceful fallback)", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
    const logger = createLogger({ minLevel: "nonexistent" });
    const spy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.silly("msg");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    warnSpy.mockRestore();
  });

  it("warns once about an unknown minLevel", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});

    createLogger({ minLevel: "verbose" });
    createLogger({ minLevel: "verbose" });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('unknown minLevel "verbose"'), { code: "LOGMOJI_UNKNOWN_LEVEL" });
    warnSpy.mockRestore();
  });

  it("does not warn for a valid minLevel", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});

    createLogger({ minLevel: "warn" });

    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

describe("levels allowlist", () => {
  it("only outputs listed levels", () => {
    const logger = createLogger({ levels: ["warn", "info"] });
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.warn("shown");
    logger.info("shown");
    logger.debug("hidden");
    logger.error("hidden");

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
    infoSpy.mockRestore();
    logSpy.mockRestore();
  });

  it("ignores invalid level names in the allowlist and warns about them", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
    const logger = createLogger({ levels: ["info", "notavalidlevel"] });
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.info("shown");
    logger.debug("hidden");

    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"notavalidlevel"'), { code: "LOGMOJI_UNKNOWN_LEVEL" });
    infoSpy.mockRestore();
    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("falls back to logging every level when the allowlist has only unknown names", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
    const logger = createLogger({ levels: ["nope"] });
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    logger.error("must not be silenced");

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"nope"'), { code: "LOGMOJI_UNKNOWN_LEVEL" });
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("falls back to minLevel when the allowlist has only unknown names", () => {
    const warnSpy = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
    const logger = createLogger({ levels: ["nope2"], minLevel: "error" });
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    logger.debug("hidden by minLevel");
    logger.error("shown");

    expect(logSpy).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    logSpy.mockRestore();
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("levels takes precedence over minLevel when both are set", () => {
    const logger = createLogger({ levels: ["debug"], minLevel: "error" });
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    logger.debug("shown by allowlist");
    logger.error("hidden by allowlist");

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();

    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("logs everything when levels is an empty array", () => {
    const logger = createLogger({ levels: [] });
    const spy = jest.spyOn(console, "log").mockImplementation(() => {});

    logger.silly("msg");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("custom logSymbols", () => {
  it("overrides the default emoji when a valid emoji is provided", () => {
    const logger = createLogger({ logSymbols: { info: "🔥" } });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("🔥"));
    spy.mockRestore();
  });

  it("falls back to the default emoji when an invalid value is provided", () => {
    const logger = createLogger({ logSymbols: { info: "not-an-emoji" } });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    // default info emoji is 📄
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("📄"));
    spy.mockRestore();
  });
});

describe("custom logColors", () => {
  beforeEach(() => {
    process.env.FORCE_COLOR = "1";
  });

  it("overrides the default color when a valid ANSI code is provided", () => {
    const blueAnsi = "\x1b[34m";
    const logger = createLogger({ logColors: { info: blueAnsi } });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining(blueAnsi));
    spy.mockRestore();
  });

  it("falls back to the default color when an invalid ANSI code is provided", () => {
    const logger = createLogger({ logColors: { info: "not-a-color" } });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    // default info color is reset \x1b[0m
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("\x1b[0m"));
    spy.mockRestore();
  });
});

describe("createContext", () => {
  it("returns all 11 log methods", () => {
    const logger = createLogger({});
    const ctx = logger.createContext("Auth");
    const levels = ["success", "fail", "warn", "error", "info", "log", "alert", "crit", "warning", "debug", "silly"];
    levels.forEach((level) => expect(typeof ctx[level]).toBe("function"));
  });

  it("prefixes output with the context label", () => {
    const logger = createLogger({});
    const ctx = logger.createContext("Auth");
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    ctx.info("test message");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("Auth"));
    spy.mockRestore();
  });

  it("does not include context prefix when using root logger directly", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("test message");

    expect(spy).toHaveBeenCalledWith(expect.not.stringContaining("Auth"));
    spy.mockRestore();
  });

  it("returns an object that also has a createContext method (supports nesting)", () => {
    const logger = createLogger({});
    const ctx = logger.createContext("HTTP");
    expect(typeof ctx.createContext).toBe("function");
  });

  it("nested createContext concatenates labels with ' > '", () => {
    const logger = createLogger({});
    const nested = logger.createContext("HTTP").createContext("GET /users");
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    nested.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("HTTP > GET /users"));
    spy.mockRestore();
  });

  it("triple nesting joins all three labels", () => {
    const logger = createLogger({});
    const deep = logger.createContext("App").createContext("HTTP").createContext("Auth");
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    deep.info("msg");

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("App > HTTP > Auth"));
    spy.mockRestore();
  });
});

describe("warn and warning", () => {
  it("warn routes to console.warn", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "warn").mockImplementation(() => {});

    logger.warn("msg");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("warning routes to console.warn", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "warn").mockImplementation(() => {});

    logger.warning("msg");

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("line format", () => {
  it("writes one string with the message and no trailing space", () => {
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy.mock.calls[0]).toEqual(["📄 Info: msg"]);
    spy.mockRestore();
  });

  it("ends a colored line with the reset code right after the message", () => {
    process.env.FORCE_COLOR = "1";
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.success("done", 2);

    expect(spy.mock.calls[0]).toEqual(["\x1b[32m✅ Success: done \x1b[33m2\x1b[39m\x1b[0m"]);
    spy.mockRestore();
  });

  it("puts one space between the timestamp and the emoji", () => {
    const logger = createLogger({ timestamp: true });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy.mock.calls[0][0]).toMatch(/^\[[^\]]+\] 📄 Info: msg$/);
    spy.mockRestore();
  });

  it("does not treat a % in the context as a format specifier", () => {
    const logger = createLogger({}).createContext("100%s");
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("a", "b");

    expect(spy.mock.calls[0]).toEqual(["📄 Info: 100%s a b"]);
    spy.mockRestore();
  });
});

describe("color detection", () => {
  let stdoutTTY;
  let stderrTTY;

  beforeEach(() => {
    stdoutTTY = process.stdout.isTTY;
    stderrTTY = process.stderr.isTTY;
  });

  afterEach(() => {
    setTTY(process.stdout, stdoutTTY);
    setTTY(process.stderr, stderrTTY);
  });

  it("writes no ANSI codes when stdout is not a terminal", () => {
    setTTY(process.stdout, false);
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.success("msg");

    expect(spy.mock.calls[0][0]).not.toContain("\x1b[");
    spy.mockRestore();
  });

  it("colors output on a terminal", () => {
    setTTY(process.stdout, true);
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.success("msg");

    expect(spy.mock.calls[0][0]).toBe("\x1b[32m✅ Success: msg\x1b[0m");
    spy.mockRestore();
  });

  it("checks stderr, not stdout, for error lines", () => {
    setTTY(process.stdout, true);
    setTTY(process.stderr, false);
    const logger = createLogger({});
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});

    logger.error("msg");

    expect(spy.mock.calls[0][0]).toBe("🚨 Error: msg");
    spy.mockRestore();
  });

  it("respects NO_COLOR on a terminal", () => {
    setTTY(process.stdout, true);
    process.env.NO_COLOR = "1";
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.success("msg");

    expect(spy.mock.calls[0][0]).toBe("✅ Success: msg");
    spy.mockRestore();
  });

  it("ignores an empty NO_COLOR", () => {
    setTTY(process.stdout, true);
    process.env.NO_COLOR = "";
    const logger = createLogger({});
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.success("msg");

    expect(spy.mock.calls[0][0]).toContain("\x1b[32m");
    spy.mockRestore();
  });

  it("FORCE_COLOR=1 colors a pipe and FORCE_COLOR=0 turns color off on a terminal", () => {
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    setTTY(process.stdout, false);
    process.env.FORCE_COLOR = "1";
    createLogger({}).success("forced");

    setTTY(process.stdout, true);
    process.env.FORCE_COLOR = "0";
    createLogger({}).success("off");

    expect(spy.mock.calls[0][0]).toBe("\x1b[32m✅ Success: forced\x1b[0m");
    expect(spy.mock.calls[1][0]).toBe("✅ Success: off");
    spy.mockRestore();
  });
});

describe("validateEmoji", () => {
  const config = new ConfigClass({});

  it.each(["🔥", "⚠️", "🛠️", "🇹🇷", "1️⃣", "👩‍💻"])("accepts %s", (emoji) => {
    expect(config.validateEmoji(emoji)).toBe(emoji);
  });

  it.each(["1", "#", "*", "abc", ""])("rejects %p", (value) => {
    expect(config.validateEmoji(value)).toBeNull();
  });

  it("falls back to the default symbol for a digit", () => {
    const logger = createLogger({ logSymbols: { info: "1" } });
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("msg");

    expect(spy.mock.calls[0][0]).toBe("📄 Info: msg");
    spy.mockRestore();
  });
});

describe("npm package contents", () => {
  it("ships the runtime and its types, without tests", () => {
    const root = path.join(__dirname, "..", "..");
    const [pack] = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: root, encoding: "utf8" }));
    const files = pack.files.map((f) => f.path).sort();

    expect(files).toEqual(expect.arrayContaining(["package.json", "src/index.js", "src/index.mjs", "src/config.class.js", "src/utils/format-date.js", "types/index.d.ts"]));
    expect(files.filter((f) => /tests\/|get-date-log|^\.github\//.test(f))).toEqual([]);
  });
});

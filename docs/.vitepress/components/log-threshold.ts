/** Level sets and defaults from each project's own docs, read 2 January 2027. */
export interface Level {
  name: string
  value: number
}

export interface Library {
  id: string
  label: string
  /** True where a higher number is more severe. */
  up: boolean
  /** Level kept when nothing is set. */
  start: string
  levels: Level[]
  lang: string
  code: (level: string) => string
  note: string
}

const set = (text: string): Level[] =>
  text.split(' ').map((part) => {
    const [name, value] = part.split(':')
    return { name, value: Number(value) }
  })

export const LIBRARIES: Library[] = [
  {
    id: 'python', label: 'Python logging', up: true, start: 'WARNING',
    levels: set('DEBUG:10 INFO:20 WARNING:30 ERROR:40 CRITICAL:50'), lang: 'Python',
    code: (l) => `import logging\n\nlogging.basicConfig(level=logging.${l})`,
    note: 'With nothing set, INFO and DEBUG are dropped.'
  },
  {
    id: 'pino', label: 'pino (Node.js)', up: true, start: 'info',
    levels: set('trace:10 debug:20 info:30 warn:40 error:50 fatal:60'), lang: 'Node.js',
    code: (l) => `const logger = require("pino")({ level: "${l}" });`,
    note: 'The default is info.'
  },
  {
    id: 'winston', label: 'winston (Node.js)', up: false, start: 'info',
    levels: set('silly:6 debug:5 verbose:4 http:3 info:2 warn:1 error:0'), lang: 'Node.js',
    code: (l) => `const winston = require("winston");\n\nconst logger = winston.createLogger({\n  level: "${l}",\n  transports: [new winston.transports.Console()],\n});`,
    note: 'The default is info, so http, verbose, debug and silly are dropped.'
  },
  {
    id: 'log4j', label: 'Log4j 2 (Java)', up: false, start: 'ERROR',
    levels: set('TRACE:600 DEBUG:500 INFO:400 WARN:300 ERROR:200 FATAL:100'), lang: 'log4j2.xml, inside Loggers',
    code: (l) => `<Root level="${l}">\n  <AppenderRef ref="CONSOLE"/>\n</Root>`,
    note: 'Without a configured root level, Log4j keeps only ERROR and FATAL.'
  },
  {
    id: 'dotnet', label: '.NET ILogger', up: true, start: 'Information',
    levels: set('Trace:0 Debug:1 Information:2 Warning:3 Error:4 Critical:5'), lang: 'appsettings.json',
    code: (l) => `{\n  "Logging": {\n    "LogLevel": { "Default": "${l}" }\n  }\n}`,
    note: 'The default is Information.'
  },
  {
    id: 'slog', label: 'Go slog', up: true, start: 'Info',
    levels: set('Debug:-4 Info:0 Warn:4 Error:8'), lang: 'Go',
    code: (l) => `opts := &slog.HandlerOptions{Level: slog.Level${l}}\nlogger := slog.New(slog.NewTextHandler(os.Stderr, opts))`,
    note: 'The default is Info. The gaps leave room for your own levels.'
  },
  {
    id: 'journalctl', label: 'syslog, with journalctl', up: false, start: 'debug',
    levels: set('debug:7 info:6 notice:5 warning:4 err:3 crit:2 alert:1 emerg:0'), lang: 'Shell',
    code: (l) => `journalctl -p ${l}`,
    note: 'Without -p, journalctl shows every level.'
  }
]

/** Levels are listed from least to most severe, so the position decides. */
export function isPrinted(library: Library, level: string, threshold: string): boolean {
  const at = (name: string) => library.levels.findIndex((l) => l.name === name)
  return at(level) >= at(threshold)
}

---
title: "Log Levels: What Prints in Python, Node.js and Java"
titleTemplate: false
description: "Pick a logger and a level to see which messages print. Log levels in Python, pino, winston, Log4j, .NET, Go and syslog, with defaults and when to use each."
headline: "What each log level means and when to use it"
date: "2026-11-28"
updated: "2027-01-02"
keyword: "log levels"
faq: [{"q": "What are the standard log levels?", "a": "Most loggers use trace, debug, info, warn, error and fatal. Python has five: DEBUG, INFO, WARNING, ERROR and CRITICAL. The syslog standard, RFC 5424, defines eight, from Emergency to Debug."}, {"q": "What is the default log level in Python?", "a": "WARNING. Until you change it, logging.info() and logging.debug() print nothing. Call logging.basicConfig(level=logging.INFO) once at the start of the program to see info messages."}, {"q": "Which log level should production use?", "a": "Info is the usual choice, and it is the default in pino, winston and .NET. Lower it to debug only while you investigate a problem."}, {"q": "Is a warning an error?", "a": "No. A warning means something unexpected happened and the program handled it. An error means an operation failed."}]
---

# What each log level means and when to use it

<p class="post-meta">By <a href="https://halit.org">Halit Sever</a> · <time datetime="2026-11-28">28 November 2026</time> · Updated <time datetime="2027-01-02">2 January 2027</time></p>

<p class="lead">A log level says how serious a message is. You set one level as the threshold, and the logger drops everything less serious. Pick your logger below to see what it prints, and what it drops when you set nothing.</p>

<script setup>
import LogThreshold from '../.vitepress/components/LogThreshold.vue'
</script>

<LogThreshold />

The level names, numbers and defaults come from each project's own documentation or source code, read on 2 January 2027.

## The common levels

The names differ a little between libraries, but most loggers ship a set close to this one. The meanings below follow how the levels are described in [RFC 5424](https://www.rfc-editor.org/rfc/rfc5424#section-6.2.1) (the syslog standard) and in the pino and winston docs.

| Level | Use it for |
| --- | --- |
| `trace` | Step-by-step detail, usually only while chasing one bug. Example: "entering `parseHeader()` with 3 bytes left" |
| `debug` | Values and decisions a developer needs while working on the code. Example: "cache miss for key `user:42`" |
| `info` | Normal events worth keeping: start-up, shutdown, a finished job. Example: "server listening on port 3000" |
| `warn` | Something unexpected that the program handled. Example: "config file missing, using defaults" |
| `error` | An operation failed and someone may need to act. Example: "payment request returned 502" |
| `fatal` | The process cannot continue. Example: "database unreachable at start-up, exiting" |

A useful test for any message: who reads it, and what do they do next? If the answer is "nobody, unless they are debugging", it is `debug`. If someone should look at it today, it is `error`.

## Python logging levels

| Level | Value | Printed by default |
| --- | --- | --- |
| `DEBUG` | 10 | no |
| `INFO` | 20 | no |
| `WARNING` | 30 | yes |
| `ERROR` | 40 | yes |
| `CRITICAL` | 50 | yes |

There is also `NOTSET`, which is 0. A logger left at `NOTSET` uses the level of its parent. `logging.WARN` is the same number as `logging.WARNING`.

To set the log level, call `basicConfig` once, before the first message:

```python
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("app")

logger.info("server started")   # INFO:app:server started
logger.debug("cache miss")      # dropped
```

### Why Python logging.info prints nothing

We ran each of these cases with Python 3.9.

- **No level set.** The default is `WARNING`, so `logging.info("a")` is dropped and `logging.warning("b")` prints `WARNING:root:b`.
- **You set the level on the logger only.** After `getLogger("app").setLevel(logging.INFO)`, info messages still do not show. The logger lets them through, but with no handler set up, Python falls back to one that starts at `WARNING`. Call `basicConfig` as well.
- **`basicConfig` came too late.** If anything was logged first with `logging.warning()`, a later `basicConfig(level=logging.DEBUG)` changes nothing. Add `force=True`.
- **The handler has its own level.** With the logger at `INFO` and the handler at `ERROR`, only errors print. A message has to pass both.
- **Lower case.** `basicConfig(level="info")` stops with `ValueError: Unknown level: 'info'`. Write `"INFO"`.

### Log level or Python warnings?

These are two separate things. `logging.warning()` writes a log message, and the log level decides if you see it. `warnings.warn()` tells a developer that code needs a change, such as an old function, and the log level does not touch it. To send both to one place, call `logging.captureWarnings(True)`: the warnings then arrive in a logger named `py.warnings`, at level `WARNING`.

To silence one noisy library, raise only its logger and leave yours alone:

```python
logging.getLogger("noisy").setLevel(logging.ERROR)
```

## Three level sets you will meet

**syslog (RFC 5424).** Eight severities, numbered from 0 for the most severe: Emergency, Alert, Critical, Error, Warning, Notice, Informational and Debug. Many server tools and log collectors use these names.

**npm levels (winston's default).** [winston](https://github.com/winstonjs/winston) uses `error`, `warn`, `info`, `http`, `verbose`, `debug` and `silly`, numbered 0 to 6 with 0 the most important. The [winston logger guide](/blog/winston-logger) covers them.

**pino levels.** [pino](https://github.com/pinojs/pino/blob/main/docs/api.md) uses `trace`, `debug`, `info`, `warn`, `error` and `fatal`, with the values 10 to 60, plus `silent`, which turns logging off. Here a higher number means more severe. The [pino logger guide](/blog/pino-logger) shows them in use.

The direction of the numbers is the part that trips people up when they move between tools. The [log level hierarchy](/blog/log-level-hierarchy) post covers ordering and thresholds in detail.

## Which level for which message

- **Start-up and shutdown:** `info`. Include the port, version or mode, so the line answers "what started?"
- **A retry that worked:** `warn` at most. The request succeeded, but a pattern of retries is worth seeing.
- **A retry that gave up:** `error`, with the cause attached.
- **Input from users that fails validation:** usually `info` or `debug`. It is expected behaviour, not a fault in your program. Logging it as `error` hides real errors in noise.
- **Variable dumps:** `debug`, and remove the ones that stop being useful.
- **The process is about to exit because of a fault:** `fatal` (or `crit` in syslog terms).

## A Node.js example

[logmoji](/) is a small console logger for Node.js with 11 levels. Each level prints its own emoji, a label and a color, and goes to a matching console method:

| Console method | logmoji levels |
| --- | --- |
| `console.log` | `silly`, `debug`, `log` |
| `console.info` | `info`, `success` |
| `console.warn` | `warn`, `warning`, `fail` |
| `console.error` | `alert`, `error`, `crit` |

```javascript
const logger = require("logmoji")({ timestamp: true });

logger.info("Server listening on port", 3000);
logger.warn("Config file missing, using defaults");
logger.error("Payment request failed", err);
logger.debug("Cache miss for", key);
```

In Node.js, `console.log` and `console.info` write to stdout, while `console.warn` and `console.error` write to stderr ([Node.js console docs](https://nodejs.org/api/console.html)). That split means `node app.js 2> errors.txt` already separates warnings and errors from the rest.

To hide the lower levels, set `minLevel`. The [usage guide](/usage) lists every log function and the [configuration page](/config) lists all options.

```javascript
const logger = require("logmoji")({ minLevel: "warn" });
logger.info("hidden");
logger.error("shown");
```

## FAQ

### What are the standard log levels?

Most loggers use trace, debug, info, warn, error and fatal. Python has five: DEBUG, INFO, WARNING, ERROR and CRITICAL. The syslog standard, RFC 5424, defines eight, from Emergency to Debug.

### What is the default log level in Python?

`WARNING`. Until you change it, `logging.info()` and `logging.debug()` print nothing. Call `logging.basicConfig(level=logging.INFO)` once at the start of the program to see info messages.

### Which log level should production use?

Info is the usual choice, and it is the default in pino, winston and .NET. Lower it to debug only while you investigate a problem.

### Is a warning an error?

No. A warning means something unexpected happened and the program handled it. An error means an operation failed.

## Related posts

- [Setting up the pino logger in a Node.js app](/blog/pino-logger)
- [How the log level hierarchy filters messages](/blog/log-level-hierarchy)
- [Logging in Node.js without a framework](/blog/nodejs-logging-basics)
- [All posts](/blog/)

---
title: Node.js logging with logmoji
description: "Install logmoji and start Node.js logging with emojis: every log function, context loggers and level filtering."
outline: [2, 3]
---

# Getting started: install logmoji and log your first lines

## Installation

```bash
npm install --save logmoji
```

## Usage

```javascript
const logger = require("logmoji")({
  timestamp: false,
  disablePrefixText: false,
  logSymbols: {
    success: "🗣️",
  },
});

logger.success("You did it!");

// Output: 🗣️ Success: You did it!
```

## Available Log Functions

```javascript
logger.success("You did it!");
// Output: ✅ Success: You did it!

logger.fail("Build failed!");
// Output: 📛 Fail: Build failed!

logger.error("Oh crap!");
// Output: 🚨 Error: Oh crap!

logger.warn("Oops!");
// Output: 🟠 Warn: Oops!

logger.warning("Heads up!");
// Output: ⚠️ Warning: Heads up!

logger.info("FYI");
// Output: 📄 Info: FYI

logger.log("Something happened");
// Output: 📄 Log: Something happened

logger.alert("Action required!");
// Output: 😡 Alert: Action required!

logger.crit("System is down!");
// Output: 😱 Crit: System is down!

logger.debug("x = 42");
// Output: 🛠️ Debug: x = 42

logger.silly("wheee");
// Output: 🤪 Silly: wheee
```

## Context Logger

Use `createContext` to create a child logger that prefixes every log with a context label. Useful for identifying which module or service a log comes from.

```javascript
const authLogger = logger.createContext("Auth");

authLogger.info("User logged in");
// Output: 📄 Info: Auth User logged in

authLogger.error("Token expired");
// Output: 🚨 Error: Auth Token expired
```

### Nested contexts

`createContext` can be chained to build hierarchical labels. Each level is joined with ` > `.

```javascript
const httpLogger = logger.createContext("HTTP");
const reqLogger = httpLogger.createContext("GET /users");

reqLogger.info("Request received");
// Output: 📄 Info: HTTP > GET /users Request received

reqLogger.error("Unauthorized");
// Output: 🚨 Error: HTTP > GET /users Unauthorized
```

## Filtering by log level

Use `minLevel` to suppress output below a certain severity:

```javascript
const logger = require("logmoji")({ minLevel: "warn" });

logger.debug("ignored");   // suppressed
logger.info("also ignored"); // suppressed
logger.warn("shown");      // shown
logger.error("shown");     // shown
```

Level order (least → most severe):
`silly → debug → log → info → success → warn → warning → fail → alert → error → crit`

## Allowlist filtering

Use `levels` to show only specific levels regardless of severity order:

```javascript
const logger = require("logmoji")({ levels: ["debug", "error"] });

logger.debug("shown");   // shown
logger.info("hidden");   // hidden
logger.error("shown");   // shown
```

If both `levels` and `minLevel` are set, `levels` takes precedence.

## Unknown level names

A name that is not one of the 11 levels is ignored, and logmoji prints one warning through `process.emitWarning` with the code `LOGMOJI_UNKNOWN_LEVEL`. An unknown `minLevel` applies no minimum. A `levels` list keeps its valid names, and when none are valid the list is ignored as if it was not set. Either way the logger keeps printing instead of going silent.

```javascript
const logger = require("logmoji")({ minLevel: "verbose" });
// (node:1234) [LOGMOJI_UNKNOWN_LEVEL] Warning: logmoji: ignoring unknown minLevel "verbose", no minimum level is applied. Valid levels: silly, debug, log, info, success, warn, warning, fail, alert, error, crit
``` The [log level hierarchy](/blog/log-level-hierarchy) post compares this order with pino and winston.

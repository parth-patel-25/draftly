type LogContext = Record<string, unknown>

const isProduction = process.env.NODE_ENV === "production"

function write(
  level: "debug" | "info" | "warn" | "error",
  scope: string,
  message: string,
  context?: unknown
) {
  if (isProduction && (level === "debug" || level === "info")) {
    return
  }

  const prefix = `[${scope}] ${message}`
  const args = context === undefined ? [prefix] : [prefix, context]

  if (level === "error") {
    console.error(...args)
  } else if (level === "warn") {
    console.warn(...args)
  } else if (level === "info") {
    console.info(...args)
  } else {
    console.debug(...args)
  }
}

export interface Logger {
  debug: (message: string, context?: LogContext | unknown) => void
  info: (message: string, context?: LogContext | unknown) => void
  warn: (message: string, context?: LogContext | unknown) => void
  error: (message: string, context?: LogContext | unknown) => void
}

export function createLogger(scope: string): Logger {
  return {
    debug: (message, context) => write("debug", scope, message, context),
    info: (message, context) => write("info", scope, message, context),
    warn: (message, context) => write("warn", scope, message, context),
    error: (message, context) => write("error", scope, message, context),
  }
}

export const logger = createLogger("Draftly")

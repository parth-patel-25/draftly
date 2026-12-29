export type AppErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VERSION_CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "INTERNAL"

export interface AppErrorDetails {
  [key: string]: unknown
  currentVersion?: number
  updatedAt?: string
}

export class AppError extends Error {
  readonly status: number
  readonly code: AppErrorCode
  readonly details?: AppErrorDetails

  constructor(status: number, code: AppErrorCode, message: string, details?: AppErrorDetails) {
    super(message)
    this.name = "AppError"
    this.status = status
    this.code = code
    this.details = details
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(400, "BAD_REQUEST", message)
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Sign in to continue") {
    super(401, "UNAUTHENTICATED", message)
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do that") {
    super(403, "FORBIDDEN", message)
  }
}

export class NotFoundError extends AppError {
  constructor(message = "We could not find that resource") {
    super(404, "NOT_FOUND", message)
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "CONFLICT", message)
  }
}

/**
 * Raised when a write carries an outdated `baseVersion`. The caller's changes
 * were NOT applied; `details` carries the current server version so the client
 * can offer reload-or-overwrite resolution instead of silently losing work.
 */
export class VersionConflictError extends AppError {
  constructor(currentVersion: number, updatedAt: string) {
    super(
      409,
      "VERSION_CONFLICT",
      "This document was changed by someone else while you were editing. Reload the latest version or keep yours.",
      { currentVersion, updatedAt }
    )
    this.name = "VersionConflictError"
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message: string) {
    super(413, "PAYLOAD_TOO_LARGE", message)
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message: string) {
    super(415, "UNSUPPORTED_MEDIA_TYPE", message)
  }
}

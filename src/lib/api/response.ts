import { NextResponse } from "next/server"
import type { z } from "zod"

import { AppError, BadRequestError } from "@/lib/data/errors"
import { createLogger } from "@/lib/logger"
import type { ApiErrorBody } from "@/types"

const log = createLogger("API")

export class RequestValidationError extends Error {
  readonly fieldErrors: Record<string, string[]>
  readonly firstMessage: string

  constructor(fieldErrors: Record<string, string[]>, firstMessage: string) {
    super(firstMessage)
    this.name = "RequestValidationError"
    this.fieldErrors = fieldErrors
    this.firstMessage = firstMessage
  }
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status })
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
  details?: ApiErrorBody["error"]["details"]
): NextResponse {
  const body: ApiErrorBody = {
    error: {
      code,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
      ...(details ? { details } : {}),
    },
  }
  return NextResponse.json(body, { status })
}

export async function handleApiError(error: unknown, scope: string): Promise<NextResponse> {
  if (error instanceof RequestValidationError) {
    return jsonError(400, "VALIDATION_ERROR", error.firstMessage, error.fieldErrors)
  }
  if (error instanceof AppError) {
    return jsonError(error.status, error.code, error.message, undefined, error.details)
  }
  log.error(`${scope} failed`, error)
  return jsonError(500, "INTERNAL", "Something went wrong on our side. Please try again.")
}

export async function apiHandler(
  scope: string,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handler()
  } catch (error) {
    return handleApiError(error, scope)
  }
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new BadRequestError("Request body must be valid JSON")
  }
}

export async function parseBody<TSchema extends z.ZodType>(
  request: Request,
  schema: TSchema
): Promise<z.infer<TSchema>> {
  const body = await readJsonBody(request)
  return parseWithSchema(body, schema)
}

export function parseWithSchema<TSchema extends z.ZodType>(
  body: unknown,
  schema: TSchema
): z.infer<TSchema> {
  const result = schema.safeParse(body)
  if (result.success) return result.data

  const fieldErrors: Record<string, string[]> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form"
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
  }
  const firstMessage = result.error.issues[0]?.message ?? "Please check the highlighted fields"
  throw new RequestValidationError(fieldErrors, firstMessage)
}

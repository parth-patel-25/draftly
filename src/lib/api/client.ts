import type { ApiErrorBody, ApiErrorDetails } from "@/types"

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors?: Record<string, string[]>
  readonly details?: ApiErrorDetails

  constructor(
    message: string,
    status: number,
    code = "REQUEST_FAILED",
    fieldErrors?: Record<string, string[]>,
    details?: ApiErrorDetails
  ) {
    super(message)
    this.name = "ApiClientError"
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.details = details
  }
}

interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE"
  body?: unknown
  signal?: AbortSignal
  keepalive?: boolean
}

export async function apiRequest<T>(url: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, keepalive } = options
  let response: Response
  try {
    response = await fetch(url, {
      method,
      signal,
      keepalive,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error
    throw new ApiClientError(
      "We could not reach Draftly. Check your connection and try again.",
      0,
      "NETWORK_ERROR"
    )
  }

  const payload = (await response.json().catch(() => null)) as
    | { data?: T }
    | ApiErrorBody
    | null

  if (!response.ok) {
    const errorBody = payload && "error" in payload ? payload.error : null
    throw new ApiClientError(
      errorBody?.message ?? "Something went wrong. Please try again.",
      response.status,
      errorBody?.code ?? "REQUEST_FAILED",
      errorBody?.fieldErrors,
      errorBody?.details
    )
  }

  return (payload && "data" in payload ? payload.data : undefined) as T
}

// @vitest-environment jsdom
import { createElement, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { normalizeTitle, useDocumentAutosave } from "@/hooks/use-document-autosave"
import { ApiClientError, apiRequest } from "@/lib/api/client"

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>()
  return { ...actual, apiRequest: vi.fn() }
})

const mockedApiRequest = vi.mocked(apiRequest)

const DOCUMENT_ID = "doc-1"
const INITIAL_CONTENT = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }],
}
const UPDATED_AT = "2026-01-02T03:04:05.000Z"

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

function renderAutosave(canEdit = true) {
  return renderHook(
    () =>
      useDocumentAutosave({
        documentId: DOCUMENT_ID,
        initialTitle: "Draft",
        initialContent: INITIAL_CONTENT,
        initialUpdatedAt: "2026-01-01T00:00:00.000Z",
        canEdit,
      }),
    { wrapper: createWrapper() }
  )
}

describe("useDocumentAutosave", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockedApiRequest.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("debounces edits and only reports saved after the server confirms", async () => {
    mockedApiRequest.mockResolvedValue({
      id: DOCUMENT_ID,
      title: "Final title",
      updatedAt: UPDATED_AT,
    })

    const { result } = renderAutosave()

    act(() => {
      result.current.onTitleChange("Final title")
      result.current.markContentDirty(INITIAL_CONTENT)
    })
    expect(result.current.status).toBe("unsaved")
    expect(mockedApiRequest).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(899)
    })
    expect(mockedApiRequest).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/api/documents/${DOCUMENT_ID}`,
      expect.objectContaining({
        method: "PATCH",
        body: expect.objectContaining({ title: "Final title", content: INITIAL_CONTENT }),
      })
    )
    expect(result.current.status).toBe("saved")
    expect(result.current.lastSavedAt).toBe(UPDATED_AT)
  })

  it("surfaces a failure and recovers when retried", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiClientError("Saved data was rejected", 500))
      .mockResolvedValueOnce({ id: DOCUMENT_ID, title: "Draft", updatedAt: UPDATED_AT })

    const { result } = renderAutosave()

    act(() => {
      result.current.onTitleChange("Draft")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(result.current.status).toBe("error")
    expect(result.current.errorMessage).toBe("Saved data was rejected")

    act(() => {
      result.current.retry()
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.status).toBe("saved")
    expect(result.current.errorMessage).toBeNull()
  })

  it("flushes pending edits immediately before navigation", async () => {
    mockedApiRequest.mockResolvedValue({ id: DOCUMENT_ID, title: "Draft", updatedAt: UPDATED_AT })

    const { result } = renderAutosave()
    act(() => {
      result.current.onTitleChange("Draft")
    })

    let saved = false
    await act(async () => {
      saved = await result.current.flush()
    })
    expect(saved).toBe(true)
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)
    expect(result.current.status).toBe("saved")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)
  })

  it("never saves or marks dirty for read-only viewers", async () => {
    const { result } = renderAutosave(false)
    act(() => {
      result.current.onTitleChange("Blocked")
      result.current.markContentDirty(INITIAL_CONTENT)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(result.current.title).toBe("Draft")
    expect(result.current.status).toBe("saved")
    expect(mockedApiRequest).not.toHaveBeenCalled()
  })
})

describe("normalizeTitle", () => {
  it("collapses whitespace and falls back to the empty-document label", () => {
    expect(normalizeTitle("  Weekly   notes \n")).toBe("Weekly notes")
    expect(normalizeTitle("   ")).toBe("Untitled document")
  })
})

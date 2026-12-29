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
const DOCUMENT_PATH = `/api/documents/${DOCUMENT_ID}`
const INITIAL_CONTENT = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }],
}
const SERVER_CONTENT = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "From Alex" }] }],
}
const UPDATED_AT = "2026-01-02T03:04:05.000Z"
const REMOTE_AT = "2026-01-03T00:00:00.000Z"

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

type AutosaveOptions = Parameters<typeof useDocumentAutosave>[0]

function renderAutosave(canEdit = true, overrides: Partial<AutosaveOptions> = {}) {
  return renderHook(
    () =>
      useDocumentAutosave({
        documentId: DOCUMENT_ID,
        initialTitle: "Draft",
        initialContent: INITIAL_CONTENT,
        initialUpdatedAt: "2026-01-01T00:00:00.000Z",
        initialVersion: 1,
        canEdit,
        ...overrides,
      }),
    { wrapper: createWrapper() }
  )
}

function versionConflict(currentVersion: number) {
  return new ApiClientError(
    "This document was changed by someone else",
    409,
    "VERSION_CONFLICT",
    undefined,
    { currentVersion, updatedAt: REMOTE_AT }
  )
}

describe("useDocumentAutosave", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockedApiRequest.mockReset()
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("debounces edits and only reports saved after the server confirms", async () => {
    mockedApiRequest.mockResolvedValue({
      id: DOCUMENT_ID,
      title: "Final title",
      updatedAt: UPDATED_AT,
      version: 2,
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
      DOCUMENT_PATH,
      expect.objectContaining({
        method: "PATCH",
        body: expect.objectContaining({
          title: "Final title",
          content: INITIAL_CONTENT,
          baseVersion: 1,
        }),
      })
    )
    expect(result.current.status).toBe("saved")
    expect(result.current.lastSavedAt).toBe(UPDATED_AT)
  })

  it("surfaces a failure and recovers when retried", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiClientError("Saved data was rejected", 500))
      .mockResolvedValueOnce({ id: DOCUMENT_ID, title: "Draft", updatedAt: UPDATED_AT, version: 2 })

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
    mockedApiRequest.mockResolvedValue({
      id: DOCUMENT_ID,
      title: "Draft",
      updatedAt: UPDATED_AT,
      version: 2,
    })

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
      await vi.advanceTimersByTimeAsync(6_000)
    })
    expect(result.current.title).toBe("Draft")
    expect(result.current.status).toBe("saved")
    expect(mockedApiRequest).not.toHaveBeenCalled()
  })

  it("turns a stale save into an explicit conflict and keeps the local draft", async () => {
    mockedApiRequest.mockRejectedValueOnce(versionConflict(3))

    const { result } = renderAutosave()
    act(() => {
      result.current.onTitleChange("My newer title")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })

    expect(result.current.status).toBe("conflict")
    expect(result.current.conflict).toEqual({ serverVersion: 3, serverUpdatedAt: REMOTE_AT })
    expect(result.current.title).toBe("My newer title")
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)
    expect(mockedApiRequest).toHaveBeenCalledWith(
      DOCUMENT_PATH,
      expect.objectContaining({
        method: "PATCH",
        body: expect.objectContaining({ title: "My newer title", baseVersion: 1 }),
      })
    )

    // Typing while unresolved keeps the conflict and never autosaves over it.
    act(() => {
      result.current.onTitleChange("My newer title v2")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000)
    })
    expect(result.current.status).toBe("conflict")
    expect(result.current.title).toBe("My newer title v2")
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)

    // Leaving the page is blocked while the conflict is unresolved.
    let flushed = true
    await act(async () => {
      flushed = await result.current.flush()
    })
    expect(flushed).toBe(false)
    expect(mockedApiRequest).toHaveBeenCalledTimes(1)

    // "Keep my version" reloads the server version, then forces a versioned write.
    mockedApiRequest
      .mockResolvedValueOnce({
        id: DOCUMENT_ID,
        title: "Server title",
        content: SERVER_CONTENT,
        updatedAt: REMOTE_AT,
        version: 3,
      })
      .mockResolvedValueOnce({
        id: DOCUMENT_ID,
        title: "My newer title v2",
        content: INITIAL_CONTENT,
        updatedAt: UPDATED_AT,
        version: 4,
      })
    let kept = false
    await act(async () => {
      kept = await result.current.keepMyVersion()
    })
    expect(kept).toBe(true)
    expect(mockedApiRequest).toHaveBeenNthCalledWith(2, DOCUMENT_PATH, { method: "GET" })
    expect(mockedApiRequest).toHaveBeenNthCalledWith(
      3,
      DOCUMENT_PATH,
      expect.objectContaining({
        method: "PATCH",
        body: expect.objectContaining({ title: "My newer title v2", baseVersion: 3 }),
      })
    )
    expect(result.current.status).toBe("saved")
    expect(result.current.conflict).toBeNull()
    expect(result.current.lastSavedAt).toBe(UPDATED_AT)
  })

  it("reloads the latest server version and discards local changes only when asked", async () => {
    mockedApiRequest.mockRejectedValueOnce(versionConflict(2))

    const { result } = renderAutosave()
    act(() => {
      result.current.onTitleChange("Local draft")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(result.current.status).toBe("conflict")

    mockedApiRequest.mockResolvedValueOnce({
      id: DOCUMENT_ID,
      title: "Server title",
      content: SERVER_CONTENT,
      updatedAt: REMOTE_AT,
      version: 5,
    })
    let reloaded = false
    await act(async () => {
      reloaded = await result.current.reloadLatest()
    })
    expect(reloaded).toBe(true)
    expect(result.current.title).toBe("Server title")
    expect(result.current.status).toBe("saved")
    expect(result.current.conflict).toBeNull()
    expect(result.current.externalContent).toEqual({ content: SERVER_CONTENT, revision: 1 })
    expect(result.current.lastSavedAt).toBe(REMOTE_AT)

    // Nothing is written back after the reload (discarded draft is gone).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(mockedApiRequest).toHaveBeenCalledTimes(2)
  })

  it("adopts a newer server version when idle and rebases the next save on it", async () => {
    const onRemoteApplied = vi.fn()
    mockedApiRequest.mockResolvedValueOnce({
      id: DOCUMENT_ID,
      title: "From Alex",
      content: SERVER_CONTENT,
      updatedAt: REMOTE_AT,
      version: 2,
    })

    const { result } = renderAutosave(true, { onRemoteApplied })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })

    expect(mockedApiRequest).toHaveBeenCalledTimes(1)
    expect(mockedApiRequest).toHaveBeenCalledWith(DOCUMENT_PATH, { method: "GET" })
    expect(result.current.title).toBe("From Alex")
    expect(result.current.status).toBe("saved")
    expect(result.current.lastSavedAt).toBe(REMOTE_AT)
    expect(result.current.externalContent).toEqual({ content: SERVER_CONTENT, revision: 1 })
    expect(onRemoteApplied).toHaveBeenCalledWith({ title: "From Alex", updatedAt: REMOTE_AT })

    mockedApiRequest.mockResolvedValueOnce({
      id: DOCUMENT_ID,
      title: "Mine after sync",
      content: SERVER_CONTENT,
      updatedAt: UPDATED_AT,
      version: 3,
    })
    act(() => {
      result.current.onTitleChange("Mine after sync")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(mockedApiRequest).toHaveBeenLastCalledWith(
      DOCUMENT_PATH,
      expect.objectContaining({
        method: "PATCH",
        body: expect.objectContaining({ title: "Mine after sync", baseVersion: 2 }),
      })
    )
    expect(result.current.status).toBe("saved")
  })

  it("raises a conflict when a remote change is noticed while a local draft is pending", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiClientError("Temporary outage", 500))
      .mockResolvedValueOnce({
        id: DOCUMENT_ID,
        title: "Server moved on",
        content: SERVER_CONTENT,
        updatedAt: REMOTE_AT,
        version: 4,
      })

    const { result } = renderAutosave()
    act(() => {
      result.current.onTitleChange("Local pending")
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(result.current.status).toBe("error")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_100)
    })
    expect(result.current.status).toBe("conflict")
    expect(result.current.conflict).toEqual({ serverVersion: 4, serverUpdatedAt: REMOTE_AT })
    expect(result.current.title).toBe("Local pending")
  })
})

describe("normalizeTitle", () => {
  it("collapses whitespace and falls back to the empty-document label", () => {
    expect(normalizeTitle("  Weekly   notes \n")).toBe("Weekly notes")
    expect(normalizeTitle("   ")).toBe("Untitled document")
  })
})

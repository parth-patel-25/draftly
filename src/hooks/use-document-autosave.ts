"use client"

import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { JSONContent } from "@tiptap/core"

import { documentsQueryKey } from "@/hooks/use-documents"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import { AUTOSAVE_DELAY_MS, EMPTY_DOCUMENT_TITLE, MAX_TITLE_LENGTH } from "@/lib/constants"
import type { DocumentDetail } from "@/types"

export type SaveStatus = "saved" | "unsaved" | "saving" | "error"

interface Snapshot {
  title: string
  content: JSONContent
}

interface UseDocumentAutosaveOptions {
  documentId: string
  initialTitle: string
  initialContent: JSONContent
  initialUpdatedAt: string
  canEdit: boolean
}

export interface DocumentAutosave {
  title: string
  onTitleChange: (value: string) => void
  finalizeTitle: () => void
  status: SaveStatus
  lastSavedAt: string
  errorMessage: string | null
  markContentDirty: (content: JSONContent) => void
  retry: () => void
  flush: (options?: { keepalive?: boolean }) => Promise<boolean>
}

export function normalizeTitle(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH)
  return trimmed || EMPTY_DOCUMENT_TITLE
}

// Browsers cap keepalive request bodies at 64 KB; larger payloads rely on the
// beforeunload guard and the explicit flush before in-app navigation instead.
const KEEPALIVE_MAX_CHARS = 60_000

/**
 * Debounced autosave with explicit status, failure recovery, and flush hooks.
 * A save is only considered complete when the server confirms it; edits made
 * while a request is in flight are kept pending and saved on the next pass.
 */
export function useDocumentAutosave({
  documentId,
  initialTitle,
  initialContent,
  initialUpdatedAt,
  canEdit,
}: UseDocumentAutosaveOptions): DocumentAutosave {
  const queryClient = useQueryClient()
  const [title, setTitleState] = useState(initialTitle)
  const [status, setStatus] = useState<SaveStatus>("saved")
  const [lastSavedAt, setLastSavedAt] = useState(initialUpdatedAt)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const titleRef = useRef(initialTitle)
  const contentRef = useRef(initialContent)
  const pendingRef = useRef<Snapshot | null>(null)
  const versionRef = useRef(0)
  const statusRef = useRef<SaveStatus>("saved")
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef<Promise<boolean> | null>(null)
  const flushRef = useRef<DocumentAutosave["flush"]>(async () => true)

  function updateStatus(next: SaveStatus) {
    statusRef.current = next
    setStatus(next)
  }

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  function scheduleSave(delay = AUTOSAVE_DELAY_MS) {
    clearTimer()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      void performSave()
    }, delay)
  }

  async function performSave(options?: { keepalive?: boolean }): Promise<boolean> {
    if (!canEdit) return true
    if (inFlightRef.current) return inFlightRef.current

    const snapshot = pendingRef.current
    if (!snapshot) {
      updateStatus("saved")
      return true
    }

    const version = versionRef.current
    const normalizedTitle = normalizeTitle(snapshot.title)
    const payload = { title: normalizedTitle, content: snapshot.content }
    const keepalive =
      options?.keepalive === true && JSON.stringify(payload).length < KEEPALIVE_MAX_CHARS

    updateStatus("saving")
    setErrorMessage(null)

    const run = (async (): Promise<boolean> => {
      try {
        const saved = await apiRequest<DocumentDetail>(API_ROUTES.documents.byId(documentId), {
          method: "PATCH",
          body: payload,
          keepalive,
        })
        void queryClient.invalidateQueries({ queryKey: documentsQueryKey })

        if (versionRef.current === version) {
          pendingRef.current = null
          updateStatus("saved")
          setLastSavedAt(saved.updatedAt)
          if (snapshot.title.trim() === "" && titleRef.current !== normalizedTitle) {
            titleRef.current = normalizedTitle
            setTitleState(normalizedTitle)
          }
        } else {
          // Newer edits arrived while this request was in flight.
          updateStatus("unsaved")
          if (!timerRef.current) scheduleSave(250)
        }
        return true
      } catch (error) {
        const message =
          error instanceof ApiClientError
            ? error.message
            : "We couldn’t save your changes. Check your connection and try again."
        setErrorMessage(message)
        updateStatus("error")
        return false
      } finally {
        inFlightRef.current = null
      }
    })()

    inFlightRef.current = run
    return run
  }

  async function flush(options?: { keepalive?: boolean }): Promise<boolean> {
    clearTimer()
    if (!canEdit) return true

    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (inFlightRef.current) await inFlightRef.current
      if (!pendingRef.current) return statusRef.current !== "error"
      const ok = await performSave(options)
      if (!ok) return false
    }
    return !pendingRef.current && statusRef.current !== "error"
  }

  function markDirty() {
    if (!canEdit) return
    versionRef.current += 1
    if (statusRef.current !== "saving") updateStatus("unsaved")
    scheduleSave()
  }

  function markContentDirty(content: JSONContent) {
    if (!canEdit) return
    contentRef.current = content
    pendingRef.current = { title: titleRef.current, content }
    markDirty()
  }

  function onTitleChange(value: string) {
    if (!canEdit) return
    const next = value.slice(0, MAX_TITLE_LENGTH)
    titleRef.current = next
    setTitleState(next)
    pendingRef.current = { title: next, content: contentRef.current }
    markDirty()
  }

  function finalizeTitle() {
    if (!canEdit) return
    const normalized = normalizeTitle(titleRef.current)
    if (normalized !== titleRef.current) onTitleChange(normalized)
  }

  function retry() {
    clearTimer()
    void performSave()
  }

  useEffect(() => {
    flushRef.current = flush
  })

  // Guard against losing unsaved work on tab close, reload, or browser back.
  useEffect(() => {
    if (!canEdit) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!pendingRef.current && statusRef.current !== "saving") return
      event.preventDefault()
      event.returnValue = ""
    }
    function flushBeacon() {
      if (pendingRef.current || statusRef.current === "saving") {
        void flushRef.current({ keepalive: true })
      }
    }
    function handleVisibility() {
      if (document.visibilityState === "hidden") flushBeacon()
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    window.addEventListener("pagehide", flushBeacon)
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
      window.removeEventListener("pagehide", flushBeacon)
      document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [canEdit])

  // Best-effort flush if the editor unmounts for any other in-app navigation.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (canEdit && pendingRef.current) void flushRef.current({ keepalive: true })
    }
  }, [canEdit])

  return {
    title,
    onTitleChange,
    finalizeTitle,
    status,
    lastSavedAt,
    errorMessage,
    markContentDirty,
    retry,
    flush,
  }
}

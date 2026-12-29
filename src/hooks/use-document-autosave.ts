"use client"

import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { JSONContent } from "@tiptap/core"

import { documentsQueryKey } from "@/hooks/use-documents"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import {
  AUTOSAVE_DELAY_MS,
  EMPTY_DOCUMENT_TITLE,
  LIVE_SYNC_INTERVAL_MS,
  MAX_TITLE_LENGTH,
} from "@/lib/constants"
import type { DocumentDetail } from "@/types"

export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "conflict"

export interface DocumentConflict {
  serverVersion: number
  serverUpdatedAt: string
}

export type ConflictResolution = "reload" | "keep" | null

export interface ExternalDocumentContent {
  content: JSONContent
  revision: number
}

interface Snapshot {
  title: string
  content: JSONContent
}

interface UseDocumentAutosaveOptions {
  documentId: string
  initialTitle: string
  initialContent: JSONContent
  initialUpdatedAt: string
  initialVersion: number
  canEdit: boolean
  /** Called after an idle editor silently picks up a newer server version. */
  onRemoteApplied?: (update: { title: string; updatedAt: string }) => void
}

export interface DocumentAutosave {
  title: string
  onTitleChange: (value: string) => void
  finalizeTitle: () => void
  status: SaveStatus
  lastSavedAt: string
  errorMessage: string | null
  conflict: DocumentConflict | null
  conflictError: string | null
  resolving: ConflictResolution
  externalContent: ExternalDocumentContent | null
  markContentDirty: (content: JSONContent) => void
  retry: () => void
  flush: (options?: { keepalive?: boolean }) => Promise<boolean>
  /** Resolves true when the latest server version replaced local state. */
  reloadLatest: () => Promise<boolean>
  /** Resolves true when the local draft was saved over the server version. */
  keepMyVersion: () => Promise<boolean>
}

export function normalizeTitle(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH)
  return trimmed || EMPTY_DOCUMENT_TITLE
}

function conflictFromError(error: unknown): DocumentConflict | null {
  if (!(error instanceof ApiClientError)) return null
  if (error.status !== 409 || error.code !== "VERSION_CONFLICT") return null
  const serverVersion = error.details?.currentVersion
  if (typeof serverVersion !== "number") return null
  return {
    serverVersion,
    serverUpdatedAt: error.details?.updatedAt ?? new Date().toISOString(),
  }
}

function errorMessageFrom(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback
}

// Browsers cap keepalive request bodies at 64 KB; larger payloads rely on the
// beforeunload guard and the explicit flush before in-app navigation instead.
const KEEPALIVE_MAX_CHARS = 60_000

const CONFLICT_FALLBACK_MESSAGE =
  "We couldn’t resolve the conflict. Check your connection and try again."

/**
 * Debounced, optimistic-concurrency autosave.
 *
 * Every save carries the document `version` it is based on. A stale save is
 * rejected with 409 and turns into an explicit conflict state (pending edits
 * stay in memory, nothing is overwritten). While editing, a light poll + focus
 * check notices newer server versions: when the editor is idle the newer
 * version is applied automatically, and when there are unsaved local edits the
 * conflict banner is raised.
 */
export function useDocumentAutosave({
  documentId,
  initialTitle,
  initialContent,
  initialUpdatedAt,
  initialVersion,
  canEdit,
  onRemoteApplied,
}: UseDocumentAutosaveOptions): DocumentAutosave {
  const queryClient = useQueryClient()
  const [title, setTitleState] = useState(initialTitle)
  const [status, setStatus] = useState<SaveStatus>("saved")
  const [lastSavedAt, setLastSavedAt] = useState(initialUpdatedAt)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [conflict, setConflict] = useState<DocumentConflict | null>(null)
  const [conflictError, setConflictError] = useState<string | null>(null)
  const [resolving, setResolving] = useState<ConflictResolution>(null)
  const [externalContent, setExternalContent] = useState<ExternalDocumentContent | null>(null)

  const titleRef = useRef(initialTitle)
  const contentRef = useRef(initialContent)
  const pendingRef = useRef<Snapshot | null>(null)
  const editVersionRef = useRef(0)
  const baseVersionRef = useRef(initialVersion)
  const statusRef = useRef<SaveStatus>("saved")
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef<Promise<boolean> | null>(null)
  const conflictRef = useRef<DocumentConflict | null>(null)
  const resolvingRef = useRef<ConflictResolution>(null)
  const checkingRef = useRef(false)
  const externalRevisionRef = useRef(0)
  const flushRef = useRef<DocumentAutosave["flush"]>(async () => true)
  const checkRef = useRef<() => Promise<void>>(async () => undefined)
  const onRemoteAppliedRef = useRef(onRemoteApplied)

  function updateStatus(next: SaveStatus) {
    statusRef.current = next
    setStatus(next)
  }

  function updateConflict(next: DocumentConflict | null) {
    conflictRef.current = next
    setConflict(next)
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

  /** Replaces local editor state with a server snapshot (idle sync or reload). */
  function applyServerSnapshot(document: DocumentDetail) {
    baseVersionRef.current = document.version
    titleRef.current = document.title
    contentRef.current = document.content
    pendingRef.current = null
    setTitleState(document.title)
    setLastSavedAt(document.updatedAt)
    setErrorMessage(null)
    setConflictError(null)
    updateConflict(null)
    externalRevisionRef.current += 1
    setExternalContent({ content: document.content, revision: externalRevisionRef.current })
    updateStatus("saved")
  }

  async function performSave(options?: { keepalive?: boolean }): Promise<boolean> {
    if (!canEdit) return true
    if (inFlightRef.current) return inFlightRef.current
    if (conflictRef.current) return false

    const snapshot = pendingRef.current
    if (!snapshot) {
      updateStatus("saved")
      return true
    }

    const editVersion = editVersionRef.current
    const baseVersion = baseVersionRef.current
    const normalizedTitle = normalizeTitle(snapshot.title)
    const payload = { title: normalizedTitle, content: snapshot.content, baseVersion }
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
        baseVersionRef.current = typeof saved.version === "number" ? saved.version : baseVersion + 1
        void queryClient.invalidateQueries({ queryKey: documentsQueryKey })

        if (editVersionRef.current === editVersion) {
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
        const conflictInfo = conflictFromError(error)
        if (conflictInfo) {
          // Someone else saved first. Keep the pending snapshot for resolution
          // and stop autosaving until the editor chooses what to do.
          clearTimer()
          setConflictError(null)
          updateConflict(conflictInfo)
          updateStatus("conflict")
          return false
        }
        setErrorMessage(
          errorMessageFrom(
            error,
            "We couldn’t save your changes. Check your connection and try again."
          )
        )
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
    if (conflictRef.current) return false

    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (inFlightRef.current) await inFlightRef.current
      if (!pendingRef.current) return statusRef.current !== "error"
      const ok = await performSave(options)
      if (!ok) return false
    }
    return !pendingRef.current && statusRef.current !== "error" && !conflictRef.current
  }

  function markDirty() {
    if (!canEdit) return
    editVersionRef.current += 1
    if (conflictRef.current) {
      // Keep tracking the local draft, but never overwrite until resolved.
      updateStatus("conflict")
      return
    }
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

  /** Discards local edits and loads the latest server version. */
  async function reloadLatest(): Promise<boolean> {
    if (!canEdit || resolvingRef.current) return false
    resolvingRef.current = "reload"
    setResolving("reload")
    setConflictError(null)
    clearTimer()
    try {
      const latest = await apiRequest<DocumentDetail>(API_ROUTES.documents.byId(documentId), {
        method: "GET",
      })
      applyServerSnapshot(latest)
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey })
      return true
    } catch (error) {
      setConflictError(errorMessageFrom(error, CONFLICT_FALLBACK_MESSAGE))
      return false
    } finally {
      resolvingRef.current = null
      setResolving(null)
    }
  }

  /** Explicitly overwrites the server with the local draft, rebased on the latest version. */
  async function keepMyVersion(): Promise<boolean> {
    if (!canEdit || resolvingRef.current) return false
    const snapshot = pendingRef.current
    if (!snapshot) {
      return reloadLatest()
    }

    resolvingRef.current = "keep"
    setResolving("keep")
    setConflictError(null)
    clearTimer()

    try {
      // Rebase on whatever is on the server right now so the forced write is
      // deliberate and versioned rather than a blind last-write-wins save.
      const latest = await apiRequest<DocumentDetail>(API_ROUTES.documents.byId(documentId), {
        method: "GET",
      })
      const normalizedTitle = normalizeTitle(snapshot.title)
      const saved = await apiRequest<DocumentDetail>(API_ROUTES.documents.byId(documentId), {
        method: "PATCH",
        body: { title: normalizedTitle, content: snapshot.content, baseVersion: latest.version },
      })
      baseVersionRef.current =
        typeof saved.version === "number" ? saved.version : latest.version + 1
      setLastSavedAt(saved.updatedAt)
      setErrorMessage(null)
      setConflictError(null)
      updateConflict(null)
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey })

      if (snapshot.title.trim() === "" && titleRef.current !== normalizedTitle) {
        titleRef.current = normalizedTitle
        setTitleState(normalizedTitle)
      }

      if (pendingRef.current === snapshot) {
        pendingRef.current = null
        updateStatus("saved")
      } else if (pendingRef.current) {
        // The user kept typing while the overwrite was in flight.
        updateStatus("unsaved")
        scheduleSave(250)
      } else {
        updateStatus("saved")
      }
      return true
    } catch (error) {
      const conflictInfo = conflictFromError(error)
      if (conflictInfo) {
        updateConflict(conflictInfo)
        setConflictError(
          "Someone saved again before your version could be written. Review the latest version and choose again."
        )
      } else {
        setConflictError(errorMessageFrom(error, CONFLICT_FALLBACK_MESSAGE))
      }
      updateStatus("conflict")
      return false
    } finally {
      resolvingRef.current = null
      setResolving(null)
    }
  }

  /**
   * Best-effort check for a newer server version. Idle editors adopt it
   * silently; editors with unsaved local changes switch to the conflict state.
   */
  async function checkForRemoteChanges(): Promise<void> {
    if (!canEdit) return
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return
    if (checkingRef.current || inFlightRef.current || resolvingRef.current || conflictRef.current) {
      return
    }

    checkingRef.current = true
    try {
      const latest = await apiRequest<DocumentDetail>(API_ROUTES.documents.byId(documentId), {
        method: "GET",
      })
      if (typeof latest.version !== "number" || latest.version <= baseVersionRef.current) return
      // A save or a reload/overwrite may have finished while this GET was in flight.
      if (inFlightRef.current || resolvingRef.current || conflictRef.current) return
      if (latest.version <= baseVersionRef.current) return

      const hasLocalChanges = Boolean(pendingRef.current) || statusRef.current === "saving"
      if (hasLocalChanges) {
        clearTimer()
        setConflictError(null)
        updateConflict({ serverVersion: latest.version, serverUpdatedAt: latest.updatedAt })
        updateStatus("conflict")
        return
      }
      if (statusRef.current !== "saved") return

      applyServerSnapshot(latest)
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey })
      onRemoteAppliedRef.current?.({ title: latest.title, updatedAt: latest.updatedAt })
    } catch {
      // Polling is best-effort; a dropped request must never disturb an active edit.
    } finally {
      checkingRef.current = false
    }
  }

  useEffect(() => {
    flushRef.current = flush
    checkRef.current = checkForRemoteChanges
    onRemoteAppliedRef.current = onRemoteApplied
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

  // Notice other editors' saves: light polling plus an immediate check on focus.
  useEffect(() => {
    if (!canEdit) return
    const interval = window.setInterval(() => {
      void checkRef.current()
    }, LIVE_SYNC_INTERVAL_MS)
    function handleFocus() {
      void checkRef.current()
    }
    function handleVisibility() {
      if (document.visibilityState === "visible") void checkRef.current()
    }
    window.addEventListener("focus", handleFocus)
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", handleFocus)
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
    conflict,
    conflictError,
    resolving,
    externalContent,
    markContentDirty,
    retry,
    flush,
    reloadLatest,
    keepMyVersion,
  }
}

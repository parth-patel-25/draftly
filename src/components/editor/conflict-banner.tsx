"use client"

import { GitMergeIcon, Loader2Icon, RefreshCwIcon, SaveIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { ConflictResolution, DocumentConflict } from "@/hooks/use-document-autosave"
import { formatRelativeTime } from "@/lib/format"

interface ConflictBannerProps {
  conflict: DocumentConflict
  resolving: ConflictResolution
  error: string | null
  onReloadLatest: () => void
  onKeepMyVersion: () => void
}

/**
 * Persistent, non-blocking alert shown when the server has a newer version than
 * the one this editor started from. Neither action runs automatically: local
 * edits are never discarded and the other person's version is never overwritten
 * without an explicit choice.
 */
export function ConflictBanner({
  conflict,
  resolving,
  error,
  onReloadLatest,
  onKeepMyVersion,
}: ConflictBannerProps) {
  const busy = resolving !== null

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-warning/50 bg-card p-4 shadow-sheet sm:flex-row sm:items-center sm:gap-4 sm:px-5"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
        <GitMergeIcon className="size-4.5" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">
          This document changed while you were editing
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Another collaborator saved a newer version{" "}
          {formatRelativeTime(conflict.serverUpdatedAt).toLowerCase()}. Your latest edits are still
          here — <strong className="font-medium text-foreground">Reload latest</strong> discards
          them and loads the newer version;{" "}
          <strong className="font-medium text-foreground">Keep my version</strong> saves yours over
          it.
        </p>
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-lg"
          disabled={busy}
          onClick={onKeepMyVersion}
        >
          {resolving === "keep" ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            <SaveIcon />
          )}
          Keep my version
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-8 gap-1.5 rounded-lg"
          disabled={busy}
          onClick={onReloadLatest}
        >
          {resolving === "reload" ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            <RefreshCwIcon />
          )}
          Reload latest
        </Button>
      </div>
    </div>
  )
}

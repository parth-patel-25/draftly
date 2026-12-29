"use client"

import {
  AlertCircleIcon,
  CheckIcon,
  Loader2Icon,
  PencilLineIcon,
  RotateCcwIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import type { SaveStatus as SaveStatusValue } from "@/hooks/use-document-autosave"
import { formatFullDate, formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

interface SaveStatusProps {
  status: SaveStatusValue
  lastSavedAt: string
  errorMessage: string | null
  onRetry: () => void
  className?: string
}

export function SaveStatus({ status, lastSavedAt, errorMessage, onRetry, className }: SaveStatusProps) {
  if (status === "error") {
    return (
      <div className={cn("flex items-center gap-1.5", className)}>
        <span
          role="alert"
          title={errorMessage ?? undefined}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircleIcon className="size-3.5" />
          Couldn’t save
        </span>
        <Button
          variant="outline"
          size="xs"
          onClick={onRetry}
          className="h-6 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <RotateCcwIcon data-icon="inline-start" />
          Retry
        </Button>
      </div>
    )
  }

  if (status === "conflict") {
    return (
      <span
        role="status"
        aria-live="polite"
        title="Someone else saved a newer version. Review the conflict below."
        className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-destructive", className)}
      >
        <AlertCircleIcon className="size-3.5" />
        Needs review
      </span>
    )
  }

  const copy: Record<Exclude<SaveStatusValue, "error" | "conflict">, string> = {
    saved: "Saved",
    saving: "Saving…",
    unsaved: "Unsaved changes",
  }

  return (
    <span
      role="status"
      aria-live="polite"
      title={
        status === "saved"
          ? `Last saved ${formatFullDate(lastSavedAt)}`
          : "Changes save automatically in a moment"
      }
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
        status === "saved" && "text-muted-foreground",
        status === "saving" && "text-brand",
        status === "unsaved" && "text-muted-foreground",
        className
      )}
    >
      {status === "saved" && (
        <>
          <CheckIcon className="size-3.5 text-brand" />
          {copy.saved}
          <span className="hidden text-muted-foreground/80 md:inline">
            · {formatRelativeTime(lastSavedAt).toLowerCase()}
          </span>
        </>
      )}
      {status === "saving" && (
        <>
          <Loader2Icon className="size-3.5 animate-spin" />
          {copy.saving}
        </>
      )}
      {status === "unsaved" && (
        <>
          <PencilLineIcon className="size-3.5" />
          {copy.unsaved}
        </>
      )}
    </span>
  )
}

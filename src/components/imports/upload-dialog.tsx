"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  FileTextIcon,
  Loader2Icon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { UploadDropzone } from "@/components/imports/upload-dropzone"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { documentsQueryKey } from "@/hooks/use-documents"
import { formatFileSize } from "@/lib/format"
import { uploadImportFile } from "@/lib/imports/upload-client"
import { validateImportFile } from "@/lib/imports/validate-file"
import { ROUTES } from "@/lib/routes"
import type { DocumentDetail } from "@/types"

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; file: File; progress: number }
  | { status: "error"; file: File; message: string }
  | { status: "success"; document: DocumentDetail }

interface UploadDialogProps {
  onClose: () => void
}

export function UploadDialog({ onClose }: UploadDialogProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [state, setState] = useState<UploadState>({ status: "idle" })
  const abortRef = useRef<(() => void) | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      abortRef.current?.()
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    []
  )

  function startUpload(file: File) {
    const validation = validateImportFile(file)
    if (!validation.ok) {
      setState({ status: "error", file, message: validation.message })
      toast.error(validation.message)
      return
    }

    setState({ status: "uploading", file, progress: 0 })
    const handle = uploadImportFile(file, {
      onProgress: (progress) =>
        setState((previous) =>
          previous.status === "uploading" ? { ...previous, progress } : previous
        ),
    })
    abortRef.current = handle.abort

    handle.promise
      .then((document) => {
        abortRef.current = null
        setState({ status: "success", document })
        void queryClient.invalidateQueries({ queryKey: documentsQueryKey })
        toast.success(`Imported “${document.title}”`)
        timerRef.current = setTimeout(() => {
          onClose()
          router.push(ROUTES.document(document.id))
        }, 700)
      })
      .catch((error: unknown) => {
        abortRef.current = null
        if (error instanceof DOMException && error.name === "AbortError") {
          setState({ status: "idle" })
          return
        }
        const message =
          error instanceof Error ? error.message : "We couldn’t import that file. Please try again."
        setState({ status: "error", file, message })
        toast.error(message)
      })
  }

  function cancelUpload() {
    abortRef.current?.()
    abortRef.current = null
    setState({ status: "idle" })
  }

  function handleOpenChange(next: boolean) {
    if (next) return
    if (state.status === "uploading") return
    if (state.status === "success" && timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg" showCloseButton={state.status !== "uploading"}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-0.01em]">
            Import a file
          </DialogTitle>
          <DialogDescription>
            Turn a TXT, Markdown, or DOCX file into an editable Draftly document. The original file
            stays attached to the new page.
          </DialogDescription>
        </DialogHeader>

        {state.status === "idle" && (
          <>
            <UploadDropzone onFile={startUpload} />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Headings, lists, emphasis, quotes, code blocks, and links carry over. Embedded images
              and tables are simplified to text.
            </p>
          </>
        )}

        {state.status === "uploading" && (
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-muted/25 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-brand">
                <FileTextIcon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{state.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(state.file.size)} · importing…
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground">{state.progress}%</span>
            </div>
            <Progress value={state.progress} aria-label="Upload progress" className="[&>[data-slot=progress-indicator]]:bg-brand" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {state.progress >= 99 ? "Reading and converting your file…" : "Uploading securely…"}
              </p>
              <Button variant="ghost" size="sm" onClick={cancelUpload}>
                <XIcon data-icon="inline-start" />
                Cancel
              </Button>
            </div>
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col gap-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3.5"
            >
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-sm font-medium text-foreground">{state.file.name}</p>
                <p className="text-sm leading-relaxed text-destructive">{state.message}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => startUpload(state.file)}>
                <RotateCcwIcon data-icon="inline-start" />
                Try again
              </Button>
              <Button variant="outline" onClick={() => setState({ status: "idle" })}>
                Choose another file
              </Button>
            </div>
          </div>
        )}

        {state.status === "success" && (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-brand-soft/50 p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
              <CheckCircle2Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                Imported “{state.document.title}”
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2Icon className="size-3 animate-spin" />
                Opening your document…
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { useRef, useState, type DragEvent } from "react"
import { UploadCloudIcon } from "lucide-react"

import { UPLOAD_LIMITS } from "@/lib/constants"
import { cn } from "@/lib/utils"

interface UploadDropzoneProps {
  onFile: (file: File) => void
  disabled?: boolean
}

export function UploadDropzone({ onFile, disabled = false }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [isDragging, setIsDragging] = useState(false)

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (disabled) return
    dragDepth.current += 1
    if (event.dataTransfer.types.includes("Files")) setIsDragging(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!disabled) event.dataTransfer.dropEffect = "copy"
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setIsDragging(false)
    if (disabled) return
    const file = event.dataTransfer.files.item(0)
    if (file) onFile(file)
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "rounded-2xl border-2 border-dashed border-border bg-muted/25 p-1.5 transition-colors",
        isDragging && "border-brand bg-brand-soft/50"
      )}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="group flex w-full flex-col items-center gap-3 rounded-xl px-6 py-9 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-60"
      >
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-[0_1px_2px_oklch(0.3_0.02_60/0.06)] transition-colors",
            isDragging
              ? "border-brand bg-brand text-brand-foreground"
              : "group-hover:border-brand/50 group-hover:text-brand"
          )}
        >
          <UploadCloudIcon className="size-5" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            {isDragging ? "Drop to import" : "Drag a file here, or browse"}
          </span>
          <span className="text-xs text-muted-foreground">{UPLOAD_LIMITS.description}</span>
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept={UPLOAD_LIMITS.acceptAttribute}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) onFile(file)
        }}
      />
    </div>
  )
}

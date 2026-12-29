import { cn } from "@/lib/utils"
import type { DocumentRole } from "@/types"

interface DocumentGlyphProps {
  title: string
  role: DocumentRole
  className?: string
}

export function DocumentGlyph({ title, role, className }: DocumentGlyphProps) {
  const letter = title.trim().charAt(0).toUpperCase() || "D"
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-background font-display text-[1.35rem] leading-none text-foreground shadow-[0_1px_1px_oklch(0.3_0.02_60/0.04)]",
        className
      )}
    >
      {letter}
      <span
        className={cn(
          "absolute -right-1 -bottom-1 size-2.5 rounded-full ring-2 ring-card",
          role === "owner" ? "bg-brand" : role === "editor" ? "bg-foreground/55" : "bg-muted-foreground/45"
        )}
      />
    </span>
  )
}

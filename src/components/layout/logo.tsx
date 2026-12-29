import Link from "next/link"

import { cn } from "@/lib/utils"
import { ROUTES } from "@/lib/routes"

export function LogoMark({
  className,
  tone = "default",
}: {
  className?: string
  tone?: "default" | "stage"
}) {
  const tile = tone === "stage" ? "var(--stage-foreground)" : "currentColor"
  const page = tone === "stage" ? "var(--stage)" : "var(--background)"
  const glyph = tone === "stage" ? "var(--stage-foreground)" : "currentColor"
  const dot = tone === "stage" ? "var(--stage-accent)" : "var(--brand)"

  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-8 shrink-0 text-foreground", className)}
    >
      <rect width="32" height="32" rx="9" fill={tile} />
      <path
        d="M9.5 8.25h7.1c4.15 0 6.9 2.95 6.9 7.75s-2.75 7.75-6.9 7.75H9.5V8.25Z"
        fill={page}
      />
      <path
        d="M13 11.7h3.35c1.95 0 3.15 1.55 3.15 4.3s-1.2 4.3-3.15 4.3H13V11.7Z"
        fill={glyph}
      />
      <circle cx="23.8" cy="9" r="2.55" fill={dot} />
    </svg>
  )
}

interface LogoProps {
  href?: string
  className?: string
  markClassName?: string
  wordmarkClassName?: string
  showWordmark?: boolean
}

export function Logo({
  href = ROUTES.dashboard,
  className,
  markClassName,
  wordmarkClassName,
  showWordmark = true,
}: LogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        className
      )}
      aria-label="Draftly home"
    >
      <LogoMark className={markClassName} />
      {showWordmark && (
        <span
          className={cn(
            "font-display text-[1.75rem] leading-none tracking-[-0.02em] text-foreground",
            wordmarkClassName
          )}
        >
          Draftly
        </span>
      )}
    </Link>
  )
}

"use client"

import { useEffect } from "react"
import Link from "next/link"
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react"

import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { createLogger } from "@/lib/logger"
import { ROUTES } from "@/lib/routes"

const log = createLogger("App")

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    log.error("Unhandled route error", error)
  }, [error])

  return (
    <main className="paper-wash relative flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <Logo href={ROUTES.home} className="mb-10" />

      <span className="flex size-14 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/5 text-destructive">
        <AlertTriangleIcon className="size-6" />
      </span>

      <p className="eyebrow mt-8">Something went wrong</p>
      <h1 className="mt-3 max-w-xl font-display text-[clamp(2.4rem,5.5vw,3.6rem)] leading-[1.05] tracking-[-0.025em] text-balance">
        A page slipped out of the stack.
      </h1>
      <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground">
        Your documents are safe. Try loading this view again — if it keeps happening, return to your
        library and reopen the page.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
        <Button size="lg" onClick={reset} className="rounded-xl px-5">
          <RefreshCwIcon data-icon="inline-start" />
          Try again
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-xl px-5">
          <Link href={ROUTES.dashboard}>Back to library</Link>
        </Button>
      </div>
    </main>
  )
}

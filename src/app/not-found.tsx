import Link from "next/link"
import { ArrowLeftIcon, FileQuestionIcon } from "lucide-react"

import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

export default function NotFound() {
  return (
    <main className="paper-wash relative flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <Logo href={ROUTES.home} className="mb-10" />

      <span className="flex size-14 items-center justify-center rounded-2xl border border-border bg-card text-brand shadow-lift">
        <FileQuestionIcon className="size-6" />
      </span>

      <p className="eyebrow mt-8">Page not found</p>
      <h1 className="mt-3 max-w-xl font-display text-[clamp(2.4rem,5.5vw,3.6rem)] leading-[1.05] tracking-[-0.025em] text-balance">
        This page isn’t in the notebook.
      </h1>
      <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground">
        The document may have been deleted, or you might not have access to it. Head back to your
        library to find what you’re looking for.
      </p>

      <Button asChild size="lg" className="mt-8 rounded-xl px-5">
        <Link href={ROUTES.dashboard}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back to your library
        </Link>
      </Button>
    </main>
  )
}

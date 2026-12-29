import Link from "next/link"
import { ArrowUpRightIcon, Clock3Icon } from "lucide-react"

import { PermissionBadge } from "@/components/dashboard/permission-badge"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import { formatRelativeTime } from "@/lib/format"
import { ROUTES } from "@/lib/routes"
import type { DocumentSummary } from "@/types"

export function Spotlight({ document }: { document: DocumentSummary }) {
  const ownerLabel = document.role === "owner" ? "You" : document.owner.fullName

  return (
    <section
      aria-labelledby="spotlight-heading"
      className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-lift md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-brand">
            <span className="size-1.5 rounded-full bg-brand" />
            Pick up where you left off
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3Icon className="size-3.5" />
            Edited {formatRelativeTime(document.updatedAt)}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          <h2
            id="spotlight-heading"
            className="max-w-xl font-display text-[clamp(1.9rem,3.4vw,2.5rem)] leading-[1.08] tracking-[-0.015em] text-balance"
          >
            <Link
              href={ROUTES.document(document.id)}
              className="decoration-brand/50 underline-offset-[6px] outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              {document.title}
            </Link>
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            {document.excerpt || "This page is waiting for its first sentence."}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-3 pt-1">
          <Button asChild className="h-9 rounded-lg px-3.5">
            <Link href={ROUTES.document(document.id)}>
              {document.role === "viewer" ? "Read document" : "Continue writing"}
              <ArrowUpRightIcon data-icon="inline-end" />
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <UserAvatar name={document.owner.fullName} src={document.owner.avatarUrl} size="sm" />
            <span className="text-xs text-muted-foreground">
              {document.role === "owner" ? "Owned by you" : `Shared by ${ownerLabel}`}
            </span>
            <PermissionBadge role={document.role} />
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="paper-grid relative hidden items-center justify-center overflow-hidden border-l border-border bg-muted/45 p-6 md:flex"
      >
        <div className="absolute top-8 right-10 h-44 w-52 rotate-[5deg] rounded-xl border border-border bg-background/70" />
        <div className="absolute top-10 right-8 h-44 w-52 rotate-[1.5deg] rounded-xl border border-border bg-background/90" />
        <div className="relative flex h-48 w-56 -rotate-2 flex-col gap-3 rounded-xl border border-border bg-paper p-5 shadow-sheet">
          <span className="h-1.5 w-9 rounded-full bg-brand" />
          <p className="line-clamp-2 font-display text-[1.35rem] leading-[1.12] tracking-[-0.01em] text-foreground">
            {document.title}
          </p>
          <p className="line-clamp-3 text-[0.68rem] leading-relaxed text-muted-foreground">
            {document.excerpt || "A blank page, ready when you are."}
          </p>
          <div className="mt-auto flex flex-col gap-1.5">
            <span className="h-1 w-full rounded-full bg-border" />
            <span className="h-1 w-4/5 rounded-full bg-border" />
            <span className="h-1 w-2/3 rounded-full bg-border" />
          </div>
        </div>
      </div>
    </section>
  )
}

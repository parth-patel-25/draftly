"use client"

import { useMemo } from "react"
import { AlertCircleIcon, FilePlus2Icon, RefreshCwIcon, UploadIcon } from "lucide-react"

import { DocumentList, DocumentListSkeleton } from "@/components/dashboard/document-list"
import { SearchBox } from "@/components/dashboard/search-box"
import { Spotlight } from "@/components/dashboard/spotlight"
import { Button } from "@/components/ui/button"
import type { DashboardView } from "@/lib/routes"
import type { AuthUser, DocumentSummary } from "@/types"

interface DashboardMainProps {
  user: AuthUser
  view: DashboardView
  documents: DocumentSummary[] | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  query: string
  onQueryChange: (value: string) => void
  onNewDocument: () => void
  onOpenUpload: () => void
  onRename: (document: DocumentSummary) => void
  onDelete: (document: DocumentSummary) => void
  isCreating: boolean
}

const VIEW_COPY: Record<DashboardView, { title: string; description: string }> = {
  all: {
    title: "Your library",
    description: "Every document you own or collaborate on, most recently edited first.",
  },
  shared: {
    title: "Shared with you",
    description: "Pages teammates have invited you to read or edit.",
  },
  recent: {
    title: "Recently edited",
    description: "A quick trail back to the pages that moved most recently.",
  },
}

function matchesQuery(document: DocumentSummary, query: string): boolean {
  const haystack = [document.title, document.excerpt, document.owner.fullName, document.owner.email]
    .join(" ")
    .toLowerCase()
  return haystack.includes(query)
}

export function DashboardMain({
  user,
  view,
  documents,
  isLoading,
  isError,
  onRetry,
  query,
  onQueryChange,
  onNewDocument,
  onOpenUpload,
  onRename,
  onDelete,
  isCreating,
}: DashboardMainProps) {
  const firstName = user.fullName.split(" ")[0] || "there"
  const normalizedQuery = query.trim().toLowerCase()

  const visibleDocuments = useMemo(() => {
    const source = documents ?? []
    const scoped = view === "shared" ? source.filter((doc) => doc.role !== "owner") : source
    const filtered = normalizedQuery
      ? scoped.filter((doc) => matchesQuery(doc, normalizedQuery))
      : scoped
    return [...filtered].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
  }, [documents, view, normalizedQuery])

  const spotlightDocument =
    view === "all" && !normalizedQuery ? (visibleDocuments[0] ?? null) : null

  const ownedCount = documents?.filter((doc) => doc.role === "owner").length ?? 0
  const sharedCount = documents?.filter((doc) => doc.role !== "owner").length ?? 0

  return (
    <main className="relative flex-1">
      <div className="paper-wash pointer-events-none absolute inset-x-0 top-0 h-72 opacity-70" />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 pt-7 pb-16 sm:px-8 lg:px-12 lg:pt-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox value={query} onChange={onQueryChange} className="sm:max-w-sm" />
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onOpenUpload} className="h-9 rounded-lg px-3.5">
              <UploadIcon data-icon="inline-start" />
              Upload
            </Button>
            <Button onClick={onNewDocument} disabled={isCreating} className="h-9 rounded-lg px-3.5">
              <FilePlus2Icon data-icon="inline-start" />
              {isCreating ? "Creating…" : "New document"}
            </Button>
          </div>
        </header>

        <section className="flex flex-col gap-3">
          <p className="eyebrow">
            {new Intl.DateTimeFormat("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            }).format(new Date())}
          </p>
          <h1 className="font-display text-[clamp(2.5rem,5vw,3.75rem)] leading-[1.02] tracking-[-0.025em] text-balance">
            Welcome back, {firstName}.
          </h1>
          <p className="max-w-xl text-[0.95rem] leading-relaxed text-muted-foreground">
            {isLoading
              ? "Gathering your documents…"
              : documents
                ? `${ownedCount} ${ownedCount === 1 ? "document" : "documents"} in your library, ${sharedCount} shared with you. Pick a thread and keep going.`
                : "Pick a thread and keep going."}
          </p>
        </section>

        {spotlightDocument && <Spotlight document={spotlightDocument} />}

        <section aria-labelledby="library-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2.5">
                <h2 id="library-heading" className="font-display text-[1.75rem] leading-none tracking-[-0.015em]">
                  {VIEW_COPY[view].title}
                </h2>
                {!isLoading && documents && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {visibleDocuments.length}
                  </span>
                )}
              </div>
              <p className="text-[0.82rem] text-muted-foreground">{VIEW_COPY[view].description}</p>
            </div>
          </div>

          {isError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertCircleIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">We couldn’t load your documents</p>
                  <p className="text-sm text-muted-foreground">
                    Your files are safe. Check your connection, then try once more.
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={onRetry}>
                <RefreshCwIcon data-icon="inline-start" />
                Try again
              </Button>
            </div>
          ) : isLoading ? (
            <DocumentListSkeleton />
          ) : (
            <DocumentList
              documents={visibleDocuments}
              view={view}
              query={query.trim()}
              onClearSearch={() => onQueryChange("")}
              onNewDocument={onNewDocument}
              onOpenUpload={onOpenUpload}
              onRename={onRename}
              onDelete={onDelete}
              isCreating={isCreating}
            />
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-5 text-xs text-muted-foreground">
          <span>
            <span className="font-display text-sm text-foreground">Draftly</span> — Your workspace for
            ideas and documents.
          </span>
          <span>Press / to search · changes autosave while you write</span>
        </footer>
      </div>
    </main>
  )
}

"use client"

import Link from "next/link"
import {
  FilePlus2Icon,
  MoreHorizontalIcon,
  PencilIcon,
  SearchXIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
} from "lucide-react"

import { DocumentGlyph } from "@/components/dashboard/document-glyph"
import { PermissionBadge } from "@/components/dashboard/permission-badge"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { formatFullDate, formatRelativeTime } from "@/lib/format"
import { ROUTES, type DashboardView } from "@/lib/routes"
import type { DocumentSummary } from "@/types"

interface DocumentListProps {
  documents: DocumentSummary[]
  view: DashboardView
  query: string
  onClearSearch: () => void
  onNewDocument: () => void
  onOpenUpload: () => void
  onRename: (document: DocumentSummary) => void
  onDelete: (document: DocumentSummary) => void
  isCreating: boolean
}

export function DocumentList({
  documents,
  view,
  query,
  onClearSearch,
  onNewDocument,
  onOpenUpload,
  onRename,
  onDelete,
  isCreating,
}: DocumentListProps) {
  if (documents.length === 0) {
    if (query) {
      return (
        <Empty className="rounded-2xl border border-dashed border-border bg-card/60 py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-brand-soft text-brand">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No matches for “{query}”</EmptyTitle>
            <EmptyDescription>
              Try a document title, an owner’s name, or a word you remember writing.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={onClearSearch}>
              Clear search
            </Button>
          </EmptyContent>
        </Empty>
      )
    }

    if (view === "shared") {
      return (
        <Empty className="rounded-2xl border border-dashed border-border bg-card/60 py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-brand-soft text-brand">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>Nothing shared with you yet</EmptyTitle>
            <EmptyDescription>
              When a teammate invites you to a document, it will appear here with your access level.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" asChild>
              <Link href={ROUTES.dashboard}>Go to my documents</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )
    }

    return (
      <Empty className="rounded-2xl border border-dashed border-border bg-card/60 py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="bg-brand-soft text-brand">
            <FilePlus2Icon />
          </EmptyMedia>
          <EmptyTitle>Your library is a blank page</EmptyTitle>
          <EmptyDescription>
            Start a new document from scratch, or import a file you already have and keep writing.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={onNewDocument} disabled={isCreating}>
              <FilePlus2Icon data-icon="inline-start" />
              New document
            </Button>
            <Button variant="outline" onClick={onOpenUpload}>
              <UploadIcon data-icon="inline-start" />
              Upload a file
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <ul className="divide-y divide-border/80 overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
      {documents.map((document) => (
        <DocumentRow
          key={document.id}
          document={document}
          onRename={onRename}
          onDelete={onDelete}
        />
      ))}
    </ul>
  )
}

function DocumentRow({
  document,
  onRename,
  onDelete,
}: {
  document: DocumentSummary
  onRename: (document: DocumentSummary) => void
  onDelete: (document: DocumentSummary) => void
}) {
  const canEdit = document.role === "owner" || document.role === "editor"
  const isOwner = document.role === "owner"
  const ownerLabel = isOwner ? "You" : document.owner.fullName

  return (
    <li className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-muted/35 sm:px-5">
      <DocumentGlyph title={document.title} role={document.role} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={ROUTES.document(document.id)}
            className="truncate text-[0.95rem] font-medium text-foreground decoration-brand/50 underline-offset-4 outline-none group-hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {document.title}
          </Link>
          <PermissionBadge role={document.role} className="sm:hidden" />
        </div>
        <p className="mt-0.5 line-clamp-1 text-[0.8rem] text-muted-foreground">
          {document.excerpt || "Empty document — start writing"}
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-[0.72rem] text-muted-foreground sm:hidden">
          <span>{ownerLabel}</span>
          <span aria-hidden="true">·</span>
          <span title={formatFullDate(document.updatedAt)}>{formatRelativeTime(document.updatedAt)}</span>
        </p>
      </div>

      <div className="hidden w-40 shrink-0 items-center gap-2 sm:flex lg:w-48">
        <UserAvatar name={document.owner.fullName} src={document.owner.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-foreground">{ownerLabel}</p>
          <p className="truncate text-[0.68rem] text-muted-foreground">
            {isOwner ? "Owner" : `Shared by ${document.owner.fullName.split(" ")[0]}`}
          </p>
        </div>
      </div>

      <div className="hidden w-[5.25rem] shrink-0 sm:block">
        <PermissionBadge role={document.role} />
      </div>

      <div
        className="hidden w-16 shrink-0 text-right text-xs text-muted-foreground md:block"
        title={formatFullDate(document.updatedAt)}
      >
        {formatRelativeTime(document.updatedAt)}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground opacity-80 hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 sm:data-[state=open]:opacity-100"
            aria-label={`Actions for ${document.title}`}
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.document(document.id)}>
                <PencilIcon />
                {canEdit ? "Open document" : "Read document"}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {(canEdit || isOwner) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {canEdit && (
                  <DropdownMenuItem onSelect={() => onRename(document)}>
                    <PencilIcon />
                    Rename
                  </DropdownMenuItem>
                )}
                {isOwner && (
                  <DropdownMenuItem variant="destructive" onSelect={() => onDelete(document)}>
                    <Trash2Icon />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

export function DocumentListSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3.5 border-b border-border/80 px-4 py-4 last:border-b-0 sm:px-5"
        >
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="hidden h-8 w-32 sm:block" />
          <Skeleton className="size-8 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  )
}

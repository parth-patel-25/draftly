"use client"

import { RefreshCwIcon, UserMinusIcon, UsersIcon } from "lucide-react"

import { PermissionBadge } from "@/components/dashboard/permission-badge"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { AuthUser, DocumentShare } from "@/types"

interface CollaboratorListProps {
  owner: AuthUser
  shares: DocumentShare[] | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onRevoke: (share: DocumentShare) => void
}

export function CollaboratorList({
  owner,
  shares,
  isLoading,
  isError,
  onRetry,
  onRevoke,
}: CollaboratorListProps) {
  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-xl border border-border">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="flex items-center gap-3 border-b border-border/70 px-3.5 py-3 last:border-b-0"
          >
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-sm text-muted-foreground">
          We couldn’t load who has access to this document.
        </p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCwIcon data-icon="inline-start" />
          Try again
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="max-h-64 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border">
        <li className="flex items-center gap-3 px-3.5 py-3">
          <UserAvatar name={owner.fullName} src={owner.avatarUrl} size="default" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {owner.fullName} <span className="font-normal text-muted-foreground">(you)</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">{owner.email}</p>
          </div>
          <PermissionBadge role="owner" />
        </li>

        {(shares ?? []).map((share) => (
          <li key={share.id} className="flex items-center gap-3 bg-background/40 px-3.5 py-3">
            <UserAvatar name={share.fullName} src={share.avatarUrl} size="default" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{share.fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{share.email}</p>
            </div>
            <PermissionBadge role={share.permission} />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onRevoke(share)}
              aria-label={`Revoke access for ${share.fullName}`}
              title={`Revoke access for ${share.fullName}`}
              className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <UserMinusIcon />
            </Button>
          </li>
        ))}
      </ul>

      {(shares ?? []).length === 0 && (
        <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
          <UsersIcon className="size-3.5 shrink-0" />
          Only you can open this document right now. Invite someone above to collaborate.
        </p>
      )}
    </div>
  )
}

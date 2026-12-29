"use client"

import { useState } from "react"
import { ArrowRightIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { API_ROUTES } from "@/lib/api/routes"
import { DEMO_USERS } from "@/lib/constants"
import { ROUTES } from "@/lib/routes"
import type { Profile } from "@/types"

const ROLE_HINTS: Record<string, string> = {
  "parth@draftly.demo": "Primary account · owns documents and shares them",
  "alex@draftly.demo": "Collaborator · has viewer and editor access",
  "maya@draftly.demo": "Teammate · no shared documents yet",
}

function demoPriority(email: string): number {
  const index = DEMO_USERS.findIndex((account) => account.email === email)
  return index === -1 ? DEMO_USERS.length : index
}

export function DemoLogin({ accounts }: { accounts: Profile[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const orderedAccounts = [...accounts].sort(
    (a, b) => demoPriority(a.email) - demoPriority(b.email)
  )

  async function continueAs(account: Profile) {
    if (pendingId) return
    setPendingId(account.id)
    try {
      const response = await fetch(API_ROUTES.auth.demo, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: account.id }),
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string }
        } | null
        throw new Error(payload?.error?.message ?? "Could not start the demo session")
      }
      window.location.assign(ROUTES.dashboard)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the demo session")
      setPendingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {orderedAccounts.map((account, index) => {
        const isPending = pendingId === account.id
        const isDisabled = pendingId !== null
        return (
          <button
            key={account.id}
            type="button"
            onClick={() => void continueAs(account)}
            disabled={isDisabled}
            aria-busy={isPending}
            className="group flex w-full items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5 text-left shadow-[0_1px_1px_oklch(0.3_0.02_60/0.03)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-foreground/25 hover:shadow-lift focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60"
          >
            <UserAvatar name={account.fullName} src={account.avatarUrl} size="lg" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">{account.fullName}</span>
                {index === 0 && (
                  <Badge className="h-4.5 bg-brand-soft px-1.5 text-[0.65rem] font-semibold text-foreground">
                    Start here
                  </Badge>
                )}
              </span>
              <span className="truncate text-xs text-muted-foreground">{account.email}</span>
              <span className="mt-1 text-xs leading-snug text-muted-foreground/90">
                {ROLE_HINTS[account.email] ?? "Demo account"}
              </span>
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-brand-foreground">
              {isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
              )}
            </span>
          </button>
        )
      })}
      <p className="mt-1 text-center text-xs text-muted-foreground">
        You can switch accounts at any time from the account menu.
      </p>
    </div>
  )
}

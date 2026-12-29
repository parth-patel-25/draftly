"use client"

import { useState } from "react"
import { ChevronDownIcon, LogOutIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { API_ROUTES } from "@/lib/api/routes"
import { ROUTES } from "@/lib/routes"
import { cn } from "@/lib/utils"
import type { AuthMode, AuthUser, Profile } from "@/types"

interface UserMenuProps {
  user: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
  variant?: "sidebar" | "compact"
}

async function postJson(url: string, body?: unknown): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null
    throw new Error(payload?.error?.message ?? "Something went wrong. Please try again.")
  }
}

export function UserMenu({ user, authMode, demoAccounts, variant = "sidebar" }: UserMenuProps) {
  const [pending, setPending] = useState(false)
  const otherAccounts = demoAccounts.filter((account) => account.id !== user.id)

  async function switchAccount(userId: string) {
    if (pending) return
    setPending(true)
    try {
      await postJson(API_ROUTES.auth.demo, { userId })
      window.location.assign(ROUTES.dashboard)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch accounts")
      setPending(false)
    }
  }

  async function signOut() {
    if (pending) return
    setPending(true)
    try {
      await postJson(API_ROUTES.auth.logout)
      window.location.assign(ROUTES.login)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out")
      setPending(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "h-auto w-full justify-start rounded-xl p-2 text-left hover:bg-sidebar-accent",
            variant === "compact" && "size-9 justify-center rounded-full p-0 hover:bg-muted"
          )}
          aria-label={`Account menu for ${user.fullName}`}
        >
          <UserAvatar name={user.fullName} src={user.avatarUrl} size={variant === "compact" ? "default" : "lg"} />
          {variant === "sidebar" && (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-foreground">{user.fullName}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ChevronDownIcon className="size-4 text-muted-foreground" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "sidebar" ? "start" : "end"}
        side={variant === "sidebar" ? "top" : "bottom"}
        sideOffset={8}
        className="w-64"
      >
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">{user.fullName}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {authMode === "demo" && otherAccounts.length > 0 && (
          <>
            <DropdownMenuLabel className="flex items-center gap-1.5 text-[0.68rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              <RefreshCwIcon className="size-3" />
              Switch demo account
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {otherAccounts.map((account) => (
                <DropdownMenuItem
                  key={account.id}
                  disabled={pending}
                  onSelect={(event) => {
                    event.preventDefault()
                    void switchAccount(account.id)
                  }}
                >
                  <UserAvatar name={account.fullName} src={account.avatarUrl} size="sm" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{account.fullName}</span>
                    <span className="truncate text-xs text-muted-foreground">{account.email}</span>
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={pending}
            onSelect={(event) => {
              event.preventDefault()
              void signOut()
            }}
          >
            <LogOutIcon />
            {authMode === "demo" ? "Back to sign in" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

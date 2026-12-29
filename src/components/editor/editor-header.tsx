"use client"

import { ArrowLeftIcon, Share2Icon } from "lucide-react"

import { SaveStatus } from "@/components/editor/save-status"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { UserMenu } from "@/components/layout/user-menu"
import { LogoMark } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type { SaveStatus as SaveStatusValue } from "@/hooks/use-document-autosave"
import type { AuthMode, AuthUser, Profile } from "@/types"

interface EditorHeaderProps {
  user: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
  canEdit: boolean
  canShare: boolean
  saveStatus: SaveStatusValue
  lastSavedAt: string
  errorMessage: string | null
  onRetry: () => void
  onBack: () => void
  onShare: () => void
}

export function EditorHeader({
  user,
  authMode,
  demoAccounts,
  canShare,
  canEdit,
  saveStatus,
  lastSavedAt,
  errorMessage,
  onRetry,
  onBack,
  onShare,
}: EditorHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/80 bg-background/90 px-3 backdrop-blur-md sm:gap-3 sm:px-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="h-8 shrink-0 gap-1.5 rounded-lg px-2.5 text-muted-foreground hover:text-foreground"
        aria-label="Back to library"
      >
        <ArrowLeftIcon />
        <span className="hidden sm:inline">Library</span>
      </Button>

      <Separator orientation="vertical" className="h-5 bg-border" />

      <div className="flex items-center gap-2" aria-hidden="true">
        <LogoMark className="size-7" />
        <span className="hidden font-display text-[1.4rem] leading-none tracking-[-0.02em] md:inline">
          Draftly
        </span>
      </div>

      <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
        {canEdit && (
          <SaveStatus
            status={saveStatus}
            lastSavedAt={lastSavedAt}
            errorMessage={errorMessage}
            onRetry={onRetry}
            className="mr-1"
          />
        )}

        {canShare && (
          <Button
            size="sm"
            onClick={onShare}
            className="h-8 shrink-0 gap-1.5 rounded-lg px-2.5 sm:px-3"
            aria-label="Share document"
          >
            <Share2Icon />
            <span className="hidden sm:inline">Share</span>
          </Button>
        )}

        <ThemeToggle className="hidden sm:inline-flex" />
        <UserMenu user={user} authMode={authMode} demoAccounts={demoAccounts} variant="compact" />
      </div>
    </header>
  )
}

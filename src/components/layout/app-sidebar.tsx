"use client"

import { useState } from "react"
import Link from "next/link"
import {
  Clock3Icon,
  FolderClosedIcon,
  Loader2Icon,
  MenuIcon,
  PlusIcon,
  UploadIcon,
  UsersIcon,
} from "lucide-react"

import { Logo } from "@/components/layout/logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { UserMenu } from "@/components/layout/user-menu"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { ROUTES, type DashboardView } from "@/lib/routes"
import { cn } from "@/lib/utils"
import type { AuthMode, AuthUser, DocumentSummary, Profile } from "@/types"

interface AppSidebarProps {
  user: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
  activeView: DashboardView
  documents?: DocumentSummary[]
  onNewDocument: () => void
  onOpenUpload: () => void
  isCreating: boolean
}

const NAV_ITEMS = [
  { view: "all" as const, label: "All documents", href: ROUTES.dashboard, icon: FolderClosedIcon },
  { view: "shared" as const, label: "Shared with me", href: ROUTES.shared, icon: UsersIcon },
  { view: "recent" as const, label: "Recent", href: ROUTES.recent, icon: Clock3Icon },
]

export function AppSidebar({
  user,
  authMode,
  demoAccounts,
  activeView,
  documents,
  onNewDocument,
  onOpenUpload,
  isCreating,
}: AppSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  function handleNewDocument() {
    setMobileOpen(false)
    onNewDocument()
  }

  function handleOpenUpload() {
    setMobileOpen(false)
    onOpenUpload()
  }

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-[17.5rem] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <SidebarPanel
          user={user}
          authMode={authMode}
          demoAccounts={demoAccounts}
          activeView={activeView}
          documents={documents}
          onNewDocument={onNewDocument}
          onOpenUpload={onOpenUpload}
          isCreating={isCreating}
        />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/80 bg-background/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <MenuIcon />
          </Button>
          <Logo markClassName="size-7" wordmarkClassName="text-[1.5rem]" />
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="New document"
            onClick={onNewDocument}
            disabled={isCreating}
          >
            {isCreating ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
          </Button>
          <UserMenu
            user={user}
            authMode={authMode}
            demoAccounts={demoAccounts}
            variant="compact"
          />
        </div>
      </header>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[19.25rem] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:max-w-[19.25rem]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Workspace navigation</SheetTitle>
            <SheetDescription>Move between documents, uploads, and account settings.</SheetDescription>
          </SheetHeader>
          <SidebarPanel
            user={user}
            authMode={authMode}
            demoAccounts={demoAccounts}
            activeView={activeView}
            documents={documents}
            onNewDocument={handleNewDocument}
            onOpenUpload={handleOpenUpload}
            isCreating={isCreating}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  )
}

interface SidebarPanelProps extends Omit<AppSidebarProps, "onNewDocument" | "onOpenUpload"> {
  onNavigate?: () => void
  onNewDocument: () => void
  onOpenUpload: () => void
}

function SidebarPanel({
  user,
  authMode,
  demoAccounts,
  activeView,
  documents,
  onNewDocument,
  onOpenUpload,
  isCreating,
  onNavigate,
}: SidebarPanelProps) {
  const totalCount = documents?.length
  const sharedCount = documents?.filter((doc) => doc.role !== "owner").length

  return (
    <div className="flex h-full min-h-0 flex-col px-4 pt-5 pb-4">
      <div className="flex items-center px-2">
        <Logo />
      </div>

      <Button
        onClick={onNewDocument}
        disabled={isCreating}
        className="mt-6 h-10 w-full justify-start rounded-xl px-3.5 shadow-sm"
      >
        {isCreating ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : (
          <PlusIcon data-icon="inline-start" />
        )}
        {isCreating ? "Opening a page…" : "New document"}
      </Button>

      <nav aria-label="Document library" className="mt-7 flex flex-col gap-1">
        <p className="eyebrow px-3 pb-2 text-[0.65rem]">Library</p>
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.view
          const count =
            item.view === "all" ? totalCount : item.view === "shared" ? sharedCount : undefined
          const Icon = item.icon
          return (
            <Link
              key={item.view}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-sidebar-ring/40 focus-visible:outline-none",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_var(--sidebar-border)]"
                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-brand" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/75"
                )}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {typeof count === "number" && (
                <span className="font-mono text-[0.68rem] text-muted-foreground">{count}</span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="mt-6 flex flex-col gap-1">
        <p className="eyebrow px-3 pb-1 text-[0.65rem]">Import</p>
        <button
          type="button"
          onClick={onOpenUpload}
          className="group flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring/40 focus-visible:outline-none"
        >
          <UploadIcon className="size-4 shrink-0 text-sidebar-foreground/50 group-hover:text-sidebar-foreground/75" />
          <span className="flex-1">Upload a file</span>
          <span className="text-[0.68rem] text-muted-foreground">.txt .md .docx</span>
        </button>
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {authMode === "demo" && (
          <div className="rounded-xl border border-sidebar-border bg-background/55 px-3.5 py-3">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-brand" />
              <span className="text-xs font-medium text-sidebar-foreground">Demo workspace</span>
            </div>
            <p className="mt-1.5 text-[0.7rem] leading-relaxed text-muted-foreground">
              Local SQLite persistence. Switch accounts from the menu below to test sharing.
            </p>
          </div>
        )}
        <Separator className="bg-sidebar-border" />
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <UserMenu user={user} authMode={authMode} demoAccounts={demoAccounts} />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </div>
  )
}

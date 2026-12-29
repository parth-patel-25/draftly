import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { DatabaseIcon, ShieldCheckIcon } from "lucide-react"

import { DemoLogin } from "@/components/auth/demo-login"
import { LoginStage } from "@/components/auth/login-stage"
import { SupabaseLoginForm } from "@/components/auth/supabase-login-form"
import { Logo } from "@/components/layout/logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { getCurrentUser } from "@/lib/auth/session"
import { getRepository } from "@/lib/data"
import { ROUTES } from "@/lib/routes"
import { getAuthMode } from "@/lib/supabase/config"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Draftly to write, import, and share documents.",
}

export default async function LoginPage() {
  const user = await getCurrentUser()
  if (user) redirect(ROUTES.dashboard)

  const authMode = getAuthMode()
  const accounts = authMode === "demo" ? await (await getRepository()).listProfiles() : []

  return (
    <main className="flex min-h-dvh flex-col bg-background lg:flex-row">
      <LoginStage />

      <section className="relative flex flex-1 flex-col">
        <header className="flex items-center justify-between px-6 pt-6 sm:px-10 lg:px-14">
          <Logo href={ROUTES.login} className="lg:hidden" />
          <span className="hidden lg:block" />
          <ThemeToggle />
        </header>

        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:px-14">
          <div className="flex w-full max-w-[27rem] flex-col gap-7">
            <div className="flex flex-col gap-3">
              <p className="eyebrow">{authMode === "demo" ? "Demo workspace" : "Welcome back"}</p>
              <h2 className="font-display text-[clamp(2.35rem,4.5vw,3rem)] leading-[1.05] tracking-[-0.02em] text-balance">
                {authMode === "demo" ? "Pick up where you left off." : "Sign in to your workspace."}
              </h2>
              <p className="max-w-md text-[0.95rem] leading-relaxed text-muted-foreground">
                {authMode === "demo"
                  ? "Choose a seeded account to explore Draftly. Every document, share, and import is persisted on the server — not just in this browser."
                  : "Use the email and password for your Draftly account to open your documents."}
              </p>
            </div>

            {authMode === "demo" ? (
              <>
                <div className="flex items-start gap-3 rounded-xl border border-brand/20 bg-brand-soft/60 px-4 py-3.5">
                  <DatabaseIcon className="mt-0.5 size-4 shrink-0 text-brand" />
                  <div className="flex flex-col gap-1 text-xs leading-relaxed text-ink-soft">
                    <span className="font-medium text-foreground">Demo mode — passwordless by design</span>
                    <span>
                      Supabase credentials are not configured, so accounts come from the local
                      SQLite database. Add Supabase keys to switch to real Auth, Postgres, and Storage.
                    </span>
                  </div>
                </div>
                <DemoLogin accounts={accounts} />
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheckIcon className="size-3.5" />
                  Permissions are checked on the server for every document action.
                </div>
              </>
            ) : (
              <>
                <SupabaseLoginForm />
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheckIcon className="size-3.5" />
                  Sessions are managed by Supabase Auth with secure, HTTP-only cookies.
                </div>
              </>
            )}
          </div>
        </div>

        <footer className="px-6 pb-6 text-xs text-muted-foreground sm:px-10 lg:px-14">
          <span className="font-display text-sm text-foreground">Draftly</span> — Your workspace for
          ideas and documents.
        </footer>
      </section>
    </main>
  )
}

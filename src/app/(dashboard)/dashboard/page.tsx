import type { Metadata } from "next"

import { DashboardWorkspace } from "@/components/dashboard/dashboard-workspace"
import { requireUser } from "@/lib/auth/session"
import { getRepository } from "@/lib/data"
import { parseDashboardView } from "@/lib/routes"
import { getAuthMode } from "@/lib/supabase/config"

export const metadata: Metadata = {
  title: "Library",
  description: "Your Draftly documents, shared pages, and recent writing.",
}

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const user = await requireUser()
  const params = await searchParams
  const view = parseDashboardView(params.view)
  const authMode = getAuthMode()
  const demoAccounts = authMode === "demo" ? await (await getRepository()).listProfiles() : []

  return (
    <DashboardWorkspace
      user={user}
      authMode={authMode}
      demoAccounts={demoAccounts}
      view={view}
    />
  )
}

import type { AuthMode } from "@/types"

export interface SupabaseConfig {
  url: string
  anonKey: string
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) return null
  return { url, anonKey }
}

export function getAuthMode(): AuthMode {
  const forceDemo = process.env.DRAFTLY_DEMO_MODE === "true"
  if (forceDemo) return "demo"
  return getSupabaseConfig() ? "supabase" : "demo"
}

export function isDemoMode(): boolean {
  return getAuthMode() === "demo"
}

export function getStorageBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET?.trim() || "draftly-uploads"
}

import { createServerClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"

import { getSupabaseConfig } from "@/lib/supabase/config"

/**
 * Request-scoped Supabase client using the signed-in user's session.
 * All queries run as that user, so Row Level Security is enforced.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const config = getSupabaseConfig()
  if (!config) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    )
  }

  const cookieStore = await cookies()

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Server Components cannot write cookies; route handlers can.
        }
      },
    },
  })
}

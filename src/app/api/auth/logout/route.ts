import { apiHandler, jsonOk } from "@/lib/api/response"
import { clearDemoSessionCookie } from "@/lib/auth/session"
import { getAuthMode } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export async function POST() {
  return apiHandler("POST /api/auth/logout", async () => {
    if (getAuthMode() === "demo") {
      await clearDemoSessionCookie()
    } else {
      const supabase = await createSupabaseServerClient()
      await supabase.auth.signOut()
    }
    return jsonOk({ signedOut: true })
  })
}

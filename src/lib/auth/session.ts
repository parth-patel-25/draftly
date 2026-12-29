import "server-only"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { DEMO_SESSION_COOKIE, DEMO_SESSION_TTL_SECONDS } from "@/lib/constants"
import { getRepository } from "@/lib/data"
import { createLogger } from "@/lib/logger"
import { ROUTES } from "@/lib/routes"
import { getAuthMode } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { createDemoToken, verifyDemoToken } from "@/lib/auth/demo-token"
import type { AuthUser } from "@/types"

const log = createLogger("Auth")

const isProduction = process.env.NODE_ENV === "production"

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (getAuthMode() === "supabase") {
    try {
      const supabase = await createSupabaseServerClient()
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()
      if (error || !user) return null

      const repository = await getRepository()
      const profile = await repository.getProfileById(user.id)
      if (profile) return profile

      // The SQL trigger normally creates this row. Fall back to auth metadata
      // so the UI can still identify the signed-in user if the trigger was skipped.
      return {
        id: user.id,
        email: user.email ?? "",
        fullName:
          (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
          user.email?.split("@")[0] ||
          "Draftly member",
        avatarUrl:
          typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null,
        createdAt: user.created_at,
      }
    } catch (error) {
      log.error("Failed to resolve Supabase session", error)
      return null
    }
  }

  const cookieStore = await cookies()
  const userId = verifyDemoToken(cookieStore.get(DEMO_SESSION_COOKIE)?.value)
  if (!userId) return null

  const repository = await getRepository()
  return repository.getProfileById(userId)
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) redirect(ROUTES.login)
  return user
}

export async function setDemoSessionCookie(userId: string): Promise<void> {
  const token = createDemoToken(userId, { ttlSeconds: DEMO_SESSION_TTL_SECONDS })
  const cookieStore = await cookies()
  cookieStore.set(DEMO_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/",
    maxAge: DEMO_SESSION_TTL_SECONDS,
  })
}

export async function clearDemoSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(DEMO_SESSION_COOKIE)
}

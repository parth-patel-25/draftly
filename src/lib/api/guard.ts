import { getCurrentUser } from "@/lib/auth/session"
import { UnauthenticatedError } from "@/lib/data/errors"
import type { AuthUser } from "@/types"

export async function requireApiUser(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) throw new UnauthenticatedError()
  return user
}

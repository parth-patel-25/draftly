import { apiHandler, jsonOk, parseBody } from "@/lib/api/response"
import { ForbiddenError, UnauthenticatedError } from "@/lib/data/errors"
import { getRepository } from "@/lib/data"
import { createLogger } from "@/lib/logger"
import { getAuthMode } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { loginSchema } from "@/lib/validations"

const log = createLogger("Auth")

export async function POST(request: Request) {
  return apiHandler("POST /api/auth/login", async () => {
    if (getAuthMode() !== "supabase") {
      throw new ForbiddenError("Supabase Auth is not configured. Use a demo account instead.")
    }
    const input = await parseBody(request, loginSchema)
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email.toLowerCase(),
      password: input.password,
    })

    if (error || !data.user) {
      if (error && error.status !== 400) log.warn("Supabase sign-in failed", error.message)
      throw new UnauthenticatedError("Email or password is incorrect")
    }

    const repository = await getRepository()
    const profile = await repository.getProfileById(data.user.id)
    return jsonOk({ user: profile ?? { id: data.user.id, email: data.user.email ?? input.email } })
  })
}

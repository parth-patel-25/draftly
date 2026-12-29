import { apiHandler, jsonOk, parseBody } from "@/lib/api/response"
import { setDemoSessionCookie } from "@/lib/auth/session"
import { ForbiddenError, NotFoundError } from "@/lib/data/errors"
import { getRepository } from "@/lib/data"
import { getAuthMode } from "@/lib/supabase/config"
import { demoLoginSchema } from "@/lib/validations"

export async function POST(request: Request) {
  return apiHandler("POST /api/auth/demo", async () => {
    if (getAuthMode() !== "demo") {
      throw new ForbiddenError("Demo sign-in is disabled while Supabase Auth is active")
    }
    const input = await parseBody(request, demoLoginSchema)
    const repository = await getRepository()
    const user = await repository.getProfileById(input.userId)
    if (!user) throw new NotFoundError("That demo account does not exist")

    await setDemoSessionCookie(user.id)
    return jsonOk({ user })
  })
}

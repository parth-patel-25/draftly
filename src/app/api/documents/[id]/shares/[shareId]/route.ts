import { requireApiUser } from "@/lib/api/guard"
import { apiHandler, jsonOk } from "@/lib/api/response"
import { getRepository } from "@/lib/data"
import { revokeShare } from "@/lib/sharing/service"

interface RouteContext {
  params: Promise<{ id: string; shareId: string }>
}

export async function DELETE(_request: Request, context: RouteContext) {
  return apiHandler("DELETE /api/documents/[id]/shares/[shareId]", async () => {
    const user = await requireApiUser()
    const { id, shareId } = await context.params
    const repository = await getRepository()
    await revokeShare(user, id, shareId, repository)
    return jsonOk({ revoked: true })
  })
}

import { requireApiUser } from "@/lib/api/guard"
import { apiHandler, jsonOk, parseBody } from "@/lib/api/response"
import { getRepository } from "@/lib/data"
import { listShares, shareDocument } from "@/lib/sharing/service"
import { shareDocumentSchema } from "@/lib/validations"

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  return apiHandler("GET /api/documents/[id]/shares", async () => {
    const user = await requireApiUser()
    const { id } = await context.params
    const repository = await getRepository()
    const shares = await listShares(user, id, repository)
    return jsonOk(shares)
  })
}

export async function POST(request: Request, context: RouteContext) {
  return apiHandler("POST /api/documents/[id]/shares", async () => {
    const user = await requireApiUser()
    const { id } = await context.params
    const input = await parseBody(request, shareDocumentSchema)
    const repository = await getRepository()
    const share = await shareDocument(user, id, input, repository)
    return jsonOk(share, 201)
  })
}

import { requireApiUser } from "@/lib/api/guard"
import { apiHandler, jsonOk, parseBody } from "@/lib/api/response"
import { getRepository } from "@/lib/data"
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents/service"
import { deleteStoredAttachments } from "@/lib/uploads/storage"
import { updateDocumentSchema } from "@/lib/validations"

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  return apiHandler("GET /api/documents/[id]", async () => {
    const user = await requireApiUser()
    const { id } = await context.params
    const repository = await getRepository()
    const document = await getDocument(user, id, repository)
    return jsonOk(document)
  })
}

export async function PATCH(request: Request, context: RouteContext) {
  return apiHandler("PATCH /api/documents/[id]", async () => {
    const user = await requireApiUser()
    const { id } = await context.params
    const input = await parseBody(request, updateDocumentSchema)
    const repository = await getRepository()
    const document = await updateDocument(user, repository, id, input)
    return jsonOk(document)
  })
}

export async function DELETE(_request: Request, context: RouteContext) {
  return apiHandler("DELETE /api/documents/[id]", async () => {
    const user = await requireApiUser()
    const { id } = await context.params
    const repository = await getRepository()
    const { attachmentPaths } = await deleteDocument(user, repository, id)
    await deleteStoredAttachments(attachmentPaths)
    return jsonOk({ deleted: true })
  })
}

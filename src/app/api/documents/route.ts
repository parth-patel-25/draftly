import { requireApiUser } from "@/lib/api/guard"
import { apiHandler, jsonOk, parseBody } from "@/lib/api/response"
import { getRepository } from "@/lib/data"
import { createDocument, listDocuments } from "@/lib/documents/service"
import { createDocumentSchema } from "@/lib/validations"

export async function GET(request: Request) {
  return apiHandler("GET /api/documents", async () => {
    const user = await requireApiUser()
    const repository = await getRepository()
    const documents = await listDocuments(user, repository)

    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim().toLowerCase() ?? ""
    const scope = searchParams.get("scope") ?? "all"

    const filtered = documents.filter((document) => {
      if (scope === "shared" && document.role === "owner") return false
      if (scope === "owned" && document.role !== "owner") return false
      if (!query) return true
      return [document.title, document.excerpt, document.owner.fullName, document.owner.email]
        .join(" ")
        .toLowerCase()
        .includes(query)
    })

    return jsonOk(filtered)
  })
}

export async function POST(request: Request) {
  return apiHandler("POST /api/documents", async () => {
    const user = await requireApiUser()
    const input = await parseBody(request, createDocumentSchema)
    const repository = await getRepository()
    const document = await createDocument(user, repository, input)
    return jsonOk(document, 201)
  })
}

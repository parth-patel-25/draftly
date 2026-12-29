import { requireApiUser } from "@/lib/api/guard"
import { apiHandler, jsonOk } from "@/lib/api/response"
import { UPLOAD_LIMITS } from "@/lib/constants"
import { getRepository } from "@/lib/data"
import { BadRequestError, PayloadTooLargeError } from "@/lib/data/errors"
import { importDocument } from "@/lib/imports/service"
import { validateImportFile } from "@/lib/imports/validate-file"

export const runtime = "nodejs"

export async function POST(request: Request) {
  return apiHandler("POST /api/uploads", async () => {
    const user = await requireApiUser()

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      throw new BadRequestError("Upload the file as multipart form data")
    }

    const entry = formData.get("file")
    if (!(entry instanceof File)) {
      throw new BadRequestError("Choose a file to import")
    }

    const validation = validateImportFile({ name: entry.name, size: entry.size })
    if (!validation.ok) {
      if (validation.message.includes(UPLOAD_LIMITS.maxLabel)) {
        throw new PayloadTooLargeError(validation.message)
      }
      throw new BadRequestError(validation.message)
    }

    const bytes = new Uint8Array(await entry.arrayBuffer())
    const repository = await getRepository()
    const document = await importDocument(user, repository, { fileName: entry.name, bytes })
    return jsonOk(document, 201)
  })
}

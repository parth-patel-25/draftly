import path from "node:path"

import type { DraftlyRepository } from "@/lib/data/repository"
import { BadRequestError } from "@/lib/data/errors"
import { createDocument } from "@/lib/documents/service"
import { parseImportFile } from "@/lib/imports/parse"
import { deleteStoredAttachments, storeUploadedFile } from "@/lib/uploads/storage"
import { tiptapContentSchema } from "@/lib/validations"
import type { DocumentDetail, Profile } from "@/types"

const MAX_FILE_NAME_LENGTH = 180

export function sanitizeUploadFileName(fileName: string): string {
  const base = path.basename(fileName).replace(/[\u0000-\u001f\u007f]/g, "").trim()
  return (base || "upload").slice(-MAX_FILE_NAME_LENGTH)
}

export interface ImportDocumentInput {
  fileName: string
  bytes: Uint8Array
}

/**
 * Turns an uploaded .txt/.md/.docx file into a Draftly document owned by the
 * actor, stores the original file as an attachment, and rolls back on failure.
 */
export async function importDocument(
  actor: Profile,
  repository: DraftlyRepository,
  input: ImportDocumentInput
): Promise<DocumentDetail> {
  const fileName = sanitizeUploadFileName(input.fileName)
  const parsed = await parseImportFile(fileName, input.bytes)

  const contentResult = tiptapContentSchema.safeParse(parsed.content)
  if (!contentResult.success) {
    throw new BadRequestError(
      contentResult.error.issues[0]?.message ?? "This file is too large to import as a document"
    )
  }

  const document = await createDocument(actor, repository, {
    title: parsed.title,
    content: contentResult.data,
  })

  let storagePath: string | null = null
  try {
    const stored = await storeUploadedFile({
      userId: actor.id,
      fileName,
      contentType: parsed.contentType,
      bytes: input.bytes,
    })
    storagePath = stored.storagePath

    await repository.insertAttachment({
      documentId: document.id,
      uploadedBy: actor.id,
      fileName,
      fileType: parsed.contentType,
      fileSize: input.bytes.byteLength,
      storagePath,
    })
  } catch (error) {
    if (storagePath) await deleteStoredAttachments([storagePath])
    await repository.deleteDocument(document.id).catch(() => undefined)
    throw error
  }

  return document
}

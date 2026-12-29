import type { JSONContent } from "@tiptap/core"

import { EMPTY_DOCUMENT_TITLE } from "@/lib/constants"
import { ForbiddenError, NotFoundError, VersionConflictError } from "@/lib/data/errors"
import type { DraftlyRepository, UpdateDocumentPatch } from "@/lib/data/repository"
import { EMPTY_DOCUMENT_CONTENT, normalizeContent } from "@/lib/documents/content"
import type { CreateDocumentInput, UpdateDocumentInput } from "@/lib/validations"
import type { DocumentDetail, DocumentSummary, Profile } from "@/types"

const NOT_FOUND_MESSAGE = "This document does not exist or you do not have access to it"

export async function listDocuments(
  actor: Profile,
  repository: DraftlyRepository
): Promise<DocumentSummary[]> {
  return repository.listAccessibleDocuments(actor.id)
}

export async function getDocument(
  actor: Profile,
  documentId: string,
  repository: DraftlyRepository
): Promise<DocumentDetail> {
  const document = await repository.getDocumentForUser(documentId, actor.id)
  if (!document) throw new NotFoundError(NOT_FOUND_MESSAGE)
  return document
}

export async function createDocument(
  actor: Profile,
  repository: DraftlyRepository,
  input: CreateDocumentInput = {}
): Promise<DocumentDetail> {
  const record = await repository.insertDocument({
    title: input.title?.trim() || EMPTY_DOCUMENT_TITLE,
    content: normalizeContent((input.content as JSONContent | undefined) ?? EMPTY_DOCUMENT_CONTENT),
    ownerId: actor.id,
  })
  return getDocument(actor, record.id, repository)
}

export async function updateDocument(
  actor: Profile,
  repository: DraftlyRepository,
  documentId: string,
  input: UpdateDocumentInput
): Promise<DocumentDetail> {
  const document = await getDocument(actor, documentId, repository)
  if (document.role === "viewer") {
    throw new ForbiddenError("Viewers can read this document but cannot make changes")
  }

  const patch: UpdateDocumentPatch = {}
  if (input.title !== undefined) patch.title = input.title
  if (input.content !== undefined) patch.content = normalizeContent(input.content as JSONContent)

  // When the editor tells us which version its changes are based on, the write
  // is optimistic: a newer stored version means someone else saved first and we
  // refuse to overwrite their work. Callers that omit baseVersion keep the old
  // unconditional behaviour (used by scripts and simple API clients).
  const updated = await repository.updateDocument(documentId, patch, input.baseVersion)
  if (!updated) {
    const latest = await getDocument(actor, documentId, repository)
    throw new VersionConflictError(latest.version, latest.updatedAt)
  }
  return getDocument(actor, documentId, repository)
}

export async function deleteDocument(
  actor: Profile,
  repository: DraftlyRepository,
  documentId: string
): Promise<{ attachmentPaths: string[] }> {
  const document = await getDocument(actor, documentId, repository)
  if (document.role !== "owner") {
    throw new ForbiddenError("Only the owner can delete this document")
  }
  const attachmentPaths = await repository.listAttachmentPaths(documentId)
  await repository.deleteDocument(documentId)
  return { attachmentPaths }
}

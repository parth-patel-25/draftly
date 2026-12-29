import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/data/errors"
import type { DraftlyRepository } from "@/lib/data/repository"
import type { ShareDocumentInput } from "@/lib/validations"
import type { DocumentDetail, DocumentShare, Profile } from "@/types"

async function requireOwnedDocument(
  actor: Profile,
  documentId: string,
  repository: DraftlyRepository
): Promise<DocumentDetail> {
  const document = await repository.getDocumentForUser(documentId, actor.id)
  if (!document) {
    throw new NotFoundError("This document does not exist or you do not have access to it")
  }
  if (document.role !== "owner") {
    throw new ForbiddenError("Only the owner can manage sharing for this document")
  }
  return document
}

export async function listShares(
  actor: Profile,
  documentId: string,
  repository: DraftlyRepository
): Promise<DocumentShare[]> {
  await requireOwnedDocument(actor, documentId, repository)
  return repository.listShares(documentId)
}

export async function shareDocument(
  actor: Profile,
  documentId: string,
  input: ShareDocumentInput,
  repository: DraftlyRepository
): Promise<DocumentShare> {
  await requireOwnedDocument(actor, documentId, repository)

  const email = input.email.trim().toLowerCase()
  const recipient = await repository.findProfileByEmail(email)
  if (!recipient) {
    throw new NotFoundError("No Draftly account was found for that email address")
  }
  if (recipient.id === actor.id) {
    throw new BadRequestError("You already own this document")
  }

  const existing = await repository.listShares(documentId)
  if (existing.some((share) => share.userId === recipient.id)) {
    throw new ConflictError("This person already has access to the document")
  }

  return repository.insertShare({
    documentId,
    userId: recipient.id,
    permission: input.permission,
  })
}

export async function revokeShare(
  actor: Profile,
  documentId: string,
  shareId: string,
  repository: DraftlyRepository
): Promise<void> {
  await requireOwnedDocument(actor, documentId, repository)
  const share = await repository.getShareById(shareId)
  if (!share || share.documentId !== documentId) {
    throw new NotFoundError("That collaborator no longer has access")
  }
  await repository.deleteShare(shareId)
}

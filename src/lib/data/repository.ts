import type { JSONContent } from "@tiptap/core"

import type {
  Attachment,
  DocumentDetail,
  DocumentRecord,
  DocumentShare,
  DocumentSummary,
  Profile,
  SharePermission,
} from "@/types"

export interface InsertDocumentInput {
  id?: string
  title: string
  content: JSONContent
  ownerId: string
}

export interface UpdateDocumentPatch {
  title?: string
  content?: JSONContent
}

export interface InsertShareInput {
  documentId: string
  userId: string
  permission: SharePermission
}

export interface InsertAttachmentInput {
  documentId: string
  uploadedBy: string
  fileName: string
  fileType: string
  fileSize: number
  storagePath: string
}

/**
 * Persistence boundary shared by the local SQLite demo adapter and Supabase.
 * Repositories are deliberately dumb: authorization belongs to the service layer
 * (and, for Supabase, RLS provides a second enforcement boundary).
 */
export interface DraftlyRepository {
  listProfiles(): Promise<Profile[]>
  getProfileById(id: string): Promise<Profile | null>
  findProfileByEmail(email: string): Promise<Profile | null>

  listAccessibleDocuments(userId: string): Promise<DocumentSummary[]>
  getDocumentForUser(id: string, userId: string): Promise<DocumentDetail | null>
  getDocumentRecord(id: string): Promise<DocumentRecord | null>
  insertDocument(input: InsertDocumentInput): Promise<DocumentRecord>
  /**
   * Applies a patch and bumps `version` by one. When `expectedVersion` is
   * supplied the write only happens if the stored version matches; `null`
   * means the document is missing or has moved on (optimistic conflict).
   */
  updateDocument(
    id: string,
    patch: UpdateDocumentPatch,
    expectedVersion?: number
  ): Promise<DocumentRecord | null>
  deleteDocument(id: string): Promise<void>

  listShares(documentId: string): Promise<DocumentShare[]>
  getShareById(shareId: string): Promise<DocumentShare | null>
  insertShare(input: InsertShareInput): Promise<DocumentShare>
  deleteShare(shareId: string): Promise<void>

  insertAttachment(input: InsertAttachmentInput): Promise<Attachment>
  listAttachmentPaths(documentId: string): Promise<string[]>
}

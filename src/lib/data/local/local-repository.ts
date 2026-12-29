import type { JSONContent } from "@tiptap/core"
import type { DatabaseSync } from "node:sqlite"

import { ConflictError, NotFoundError } from "@/lib/data/errors"
import type {
  DraftlyRepository,
  InsertAttachmentInput,
  InsertDocumentInput,
  InsertShareInput,
  UpdateDocumentPatch,
} from "@/lib/data/repository"
import { makeExcerpt, normalizeContent } from "@/lib/documents/content"
import { openLocalDatabase, resolveDefaultDbPath } from "@/lib/data/local/db"
import type {
  Attachment,
  DocumentDetail,
  DocumentRecord,
  DocumentRole,
  DocumentShare,
  DocumentSummary,
  Profile,
  SharePermission,
} from "@/types"

interface ProfileRow {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  created_at: string
}

interface DocumentRow extends ProfileRow {
  document_id: string
  title: string
  content: string
  owner_id: string
  document_created_at: string
  updated_at: string
  version: number
  share_permission: SharePermission | null
}

interface ShareRow {
  id: string
  document_id: string
  shared_with_user_id: string
  permission: SharePermission
  created_at: string
  email: string
  full_name: string
  avatar_url: string | null
}

const DOCUMENT_SELECT = `
  SELECT
    d.id AS document_id,
    d.title,
    d.content,
    d.owner_id,
    d.created_at AS document_created_at,
    d.updated_at,
    d.version,
    ds.permission AS share_permission,
    p.id,
    p.email,
    p.full_name,
    p.avatar_url,
    p.created_at
  FROM documents d
  JOIN profiles p ON p.id = d.owner_id
  LEFT JOIN document_shares ds
    ON ds.document_id = d.id AND ds.shared_with_user_id = ?
`

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  }
}

function parseContent(raw: string): JSONContent {
  try {
    return normalizeContent(JSON.parse(raw) as JSONContent)
  } catch {
    return normalizeContent(null)
  }
}

function rowRole(row: DocumentRow, userId: string): DocumentRole {
  return row.owner_id === userId ? "owner" : (row.share_permission ?? "viewer")
}

function mapSummary(row: DocumentRow, userId: string): DocumentSummary {
  const content = parseContent(row.content)
  return {
    id: row.document_id,
    title: row.title,
    excerpt: makeExcerpt(content),
    ownerId: row.owner_id,
    owner: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      avatarUrl: row.avatar_url,
    },
    role: rowRole(row, userId),
    createdAt: row.document_created_at,
    updatedAt: row.updated_at,
    version: row.version,
  }
}

function mapShare(row: ShareRow): DocumentShare {
  return {
    id: row.id,
    documentId: row.document_id,
    userId: row.shared_with_user_id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    permission: row.permission,
    createdAt: row.created_at,
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
}

export class LocalRepository implements DraftlyRepository {
  private readonly db: DatabaseSync

  constructor(dbPath = resolveDefaultDbPath(), seed = true) {
    this.db = openLocalDatabase(dbPath, seed)
  }

  close(): void {
    this.db.close()
  }

  async listProfiles(): Promise<Profile[]> {
    const rows = this.db
      .prepare("SELECT * FROM profiles ORDER BY full_name ASC")
      .all() as unknown as ProfileRow[]
    return rows.map(mapProfile)
  }

  async getProfileById(id: string): Promise<Profile | null> {
    const row = this.db
      .prepare("SELECT * FROM profiles WHERE id = ?")
      .get(id) as unknown as ProfileRow | undefined
    return row ? mapProfile(row) : null
  }

  async findProfileByEmail(email: string): Promise<Profile | null> {
    const row = this.db
      .prepare("SELECT * FROM profiles WHERE email = ?")
      .get(email.toLowerCase()) as unknown as ProfileRow | undefined
    return row ? mapProfile(row) : null
  }

  async listAccessibleDocuments(userId: string): Promise<DocumentSummary[]> {
    const rows = this.db
      .prepare(
        `${DOCUMENT_SELECT}
         WHERE d.owner_id = ? OR ds.id IS NOT NULL
         ORDER BY d.updated_at DESC`
      )
      .all(userId, userId) as unknown as DocumentRow[]
    return rows.map((row) => mapSummary(row, userId))
  }

  async getDocumentForUser(id: string, userId: string): Promise<DocumentDetail | null> {
    const row = this.db
      .prepare(
        `${DOCUMENT_SELECT}
         WHERE d.id = ? AND (d.owner_id = ? OR ds.id IS NOT NULL)`
      )
      .get(userId, id, userId) as unknown as DocumentRow | undefined
    if (!row) return null
    return { ...mapSummary(row, userId), content: parseContent(row.content) }
  }

  async getDocumentRecord(id: string): Promise<DocumentRecord | null> {
    const row = this.db
      .prepare("SELECT * FROM documents WHERE id = ?")
      .get(id) as unknown as
      | {
          id: string
          title: string
          content: string
          owner_id: string
          created_at: string
          updated_at: string
          version: number
        }
      | undefined
    if (!row) return null
    return {
      id: row.id,
      title: row.title,
      content: parseContent(row.content),
      ownerId: row.owner_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      version: row.version,
    }
  }

  async insertDocument(input: InsertDocumentInput): Promise<DocumentRecord> {
    const id = input.id ?? crypto.randomUUID()
    const now = new Date().toISOString()
    const content = normalizeContent(input.content)
    this.db
      .prepare(
        "INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(id, input.title, JSON.stringify(content), input.ownerId, now, now)
    return {
      id,
      title: input.title,
      content,
      ownerId: input.ownerId,
      createdAt: now,
      updatedAt: now,
      version: 1,
    }
  }

  async updateDocument(
    id: string,
    patch: UpdateDocumentPatch,
    expectedVersion?: number
  ): Promise<DocumentRecord | null> {
    const existing = await this.getDocumentRecord(id)
    if (!existing) return null
    const title = patch.title ?? existing.title
    const content = patch.content ? normalizeContent(patch.content) : existing.content
    const updatedAt = new Date().toISOString()

    // The version guard lives in the WHERE clause so the check and the write are
    // one atomic statement. A stale writer matches zero rows and gets `null`.
    const row =
      expectedVersion === undefined
        ? (this.db
            .prepare(
              `UPDATE documents
               SET title = ?, content = ?, updated_at = ?, version = version + 1
               WHERE id = ?
               RETURNING version`
            )
            .get(title, JSON.stringify(content), updatedAt, id) as
            | { version: number }
            | undefined)
        : (this.db
            .prepare(
              `UPDATE documents
               SET title = ?, content = ?, updated_at = ?, version = version + 1
               WHERE id = ? AND version = ?
               RETURNING version`
            )
            .get(title, JSON.stringify(content), updatedAt, id, expectedVersion) as
            | { version: number }
            | undefined)

    if (!row) return null
    return { ...existing, title, content, updatedAt, version: row.version }
  }

  async deleteDocument(id: string): Promise<void> {
    this.db.prepare("DELETE FROM documents WHERE id = ?").run(id)
  }

  async listShares(documentId: string): Promise<DocumentShare[]> {
    const rows = this.db
      .prepare(
        `SELECT ds.id, ds.document_id, ds.shared_with_user_id, ds.permission, ds.created_at,
                p.email, p.full_name, p.avatar_url
         FROM document_shares ds
         JOIN profiles p ON p.id = ds.shared_with_user_id
         WHERE ds.document_id = ?
         ORDER BY ds.created_at ASC`
      )
      .all(documentId) as unknown as ShareRow[]
    return rows.map(mapShare)
  }

  async getShareById(shareId: string): Promise<DocumentShare | null> {
    const row = this.db
      .prepare(
        `SELECT ds.id, ds.document_id, ds.shared_with_user_id, ds.permission, ds.created_at,
                p.email, p.full_name, p.avatar_url
         FROM document_shares ds
         JOIN profiles p ON p.id = ds.shared_with_user_id
         WHERE ds.id = ?`
      )
      .get(shareId) as unknown as ShareRow | undefined
    return row ? mapShare(row) : null
  }

  async insertShare(input: InsertShareInput): Promise<DocumentShare> {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    try {
      this.db
        .prepare(
          "INSERT INTO document_shares (id, document_id, shared_with_user_id, permission, created_at) VALUES (?, ?, ?, ?, ?)"
        )
        .run(id, input.documentId, input.userId, input.permission, now)
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("This person already has access to the document")
      }
      throw error
    }
    const share = await this.getShareById(id)
    if (!share) throw new NotFoundError("Share not found")
    return share
  }

  async deleteShare(shareId: string): Promise<void> {
    this.db.prepare("DELETE FROM document_shares WHERE id = ?").run(shareId)
  }

  async insertAttachment(input: InsertAttachmentInput): Promise<Attachment> {
    const id = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO attachments
           (id, document_id, uploaded_by, file_name, file_type, file_size, storage_path, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.documentId,
        input.uploadedBy,
        input.fileName,
        input.fileType,
        input.fileSize,
        input.storagePath,
        createdAt
      )
    return {
      id,
      documentId: input.documentId,
      uploadedBy: input.uploadedBy,
      fileName: input.fileName,
      fileType: input.fileType,
      fileSize: input.fileSize,
      storagePath: input.storagePath,
      createdAt,
    }
  }

  async listAttachmentPaths(documentId: string): Promise<string[]> {
    const rows = this.db
      .prepare("SELECT storage_path FROM attachments WHERE document_id = ?")
      .all(documentId) as unknown as Array<{ storage_path: string }>
    return rows.map((row) => row.storage_path)
  }
}

import type { JSONContent } from "@tiptap/core"
import type { SupabaseClient } from "@supabase/supabase-js"

import { ConflictError, NotFoundError } from "@/lib/data/errors"
import type {
  DraftlyRepository,
  InsertAttachmentInput,
  InsertDocumentInput,
  InsertShareInput,
  UpdateDocumentPatch,
} from "@/lib/data/repository"
import { makeExcerpt, normalizeContent } from "@/lib/documents/content"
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

interface ShareEmbedRow {
  shared_with_user_id: string
  permission: SharePermission
}

interface DocumentRow {
  id: string
  title: string
  content: unknown
  owner_id: string
  created_at: string
  updated_at: string
  version: number
  owner: ProfileRow | ProfileRow[] | null
  shares?: ShareEmbedRow[]
}

interface ShareRow {
  id: string
  document_id: string
  shared_with_user_id: string
  permission: SharePermission
  created_at: string
  profile: Pick<ProfileRow, "email" | "full_name" | "avatar_url"> | Array<Pick<ProfileRow, "email" | "full_name" | "avatar_url">> | null
}

interface AttachmentRow {
  id: string
  document_id: string
  uploaded_by: string
  file_name: string
  file_type: string
  file_size: number
  storage_path: string
  created_at: string
}

const DOCUMENT_SELECT = `
  id, title, content, owner_id, created_at, updated_at, version,
  owner:profiles!documents_owner_id_fkey(id, email, full_name, avatar_url, created_at),
  shares:document_shares(shared_with_user_id, permission)
`

const DOCUMENT_RETURNING = "id, title, content, owner_id, created_at, updated_at, version"

const SHARE_SELECT = `
  id, document_id, shared_with_user_id, permission, created_at,
  profile:profiles!document_shares_shared_with_user_id_fkey(email, full_name, avatar_url)
`

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  }
}

function roleFor(row: DocumentRow, userId: string): DocumentRole {
  if (row.owner_id === userId) return "owner"
  const share = row.shares?.find((item) => item.shared_with_user_id === userId)
  return share?.permission ?? "viewer"
}

function mapSummary(row: DocumentRow, userId: string): DocumentSummary {
  const owner = first(row.owner)
  if (!owner) throw new Error("Document owner profile is missing")
  const content = normalizeContent(row.content as JSONContent)
  return {
    id: row.id,
    title: row.title,
    excerpt: makeExcerpt(content),
    ownerId: row.owner_id,
    owner: {
      id: owner.id,
      email: owner.email,
      fullName: owner.full_name,
      avatarUrl: owner.avatar_url,
    },
    role: roleFor(row, userId),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
  }
}

function mapShare(row: ShareRow): DocumentShare {
  const profile = first(row.profile)
  return {
    id: row.id,
    documentId: row.document_id,
    userId: row.shared_with_user_id,
    email: profile?.email ?? "",
    fullName: profile?.full_name ?? "Draftly member",
    avatarUrl: profile?.avatar_url ?? null,
    permission: row.permission,
    createdAt: row.created_at,
  }
}

function mapAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    documentId: row.document_id,
    uploadedBy: row.uploaded_by,
    fileName: row.file_name,
    fileType: row.file_type,
    fileSize: row.file_size,
    storagePath: row.storage_path,
    createdAt: row.created_at,
  }
}

function mapDocumentRecord(row: Omit<DocumentRow, "owner" | "shares">): DocumentRecord {
  return {
    id: row.id,
    title: row.title,
    content: normalizeContent(row.content as JSONContent),
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
  }
}

export class SupabaseRepository implements DraftlyRepository {
  constructor(private readonly client: SupabaseClient) {}

  async listProfiles(): Promise<Profile[]> {
    const { data, error } = await this.client
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at")
      .order("full_name", { ascending: true })
    if (error) throw error
    return ((data ?? []) as ProfileRow[]).map(mapProfile)
  }

  async getProfileById(id: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at")
      .eq("id", id)
      .maybeSingle()
    if (error) throw error
    return data ? mapProfile(data as ProfileRow) : null
  }

  async findProfileByEmail(email: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at")
      .eq("email", email.toLowerCase())
      .maybeSingle()
    if (error) throw error
    return data ? mapProfile(data as ProfileRow) : null
  }

  async listAccessibleDocuments(userId: string): Promise<DocumentSummary[]> {
    const { data, error } = await this.client
      .from("documents")
      .select(DOCUMENT_SELECT)
      .order("updated_at", { ascending: false })
    if (error) throw error
    return ((data ?? []) as unknown as DocumentRow[]).map((row) => mapSummary(row, userId))
  }

  async getDocumentForUser(id: string, userId: string): Promise<DocumentDetail | null> {
    const { data, error } = await this.client
      .from("documents")
      .select(DOCUMENT_SELECT)
      .eq("id", id)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    const row = data as unknown as DocumentRow
    return {
      ...mapSummary(row, userId),
      content: normalizeContent(row.content as JSONContent),
    }
  }

  async getDocumentRecord(id: string): Promise<DocumentRecord | null> {
    const { data, error } = await this.client
      .from("documents")
      .select(DOCUMENT_RETURNING)
      .eq("id", id)
      .maybeSingle()
    if (error) throw error
    return data ? mapDocumentRecord(data as Omit<DocumentRow, "owner" | "shares">) : null
  }

  async insertDocument(input: InsertDocumentInput): Promise<DocumentRecord> {
    const now = new Date().toISOString()
    const content = normalizeContent(input.content)
    const { data, error } = await this.client
      .from("documents")
      .insert({
        ...(input.id ? { id: input.id } : {}),
        title: input.title,
        content,
        owner_id: input.ownerId,
        created_at: now,
        updated_at: now,
      })
      .select(DOCUMENT_RETURNING)
      .single()
    if (error) throw error
    return mapDocumentRecord(data as Omit<DocumentRow, "owner" | "shares">)
  }

  async updateDocument(
    id: string,
    patch: UpdateDocumentPatch,
    expectedVersion?: number
  ): Promise<DocumentRecord | null> {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (patch.title !== undefined) update.title = patch.title
    if (patch.content !== undefined) update.content = normalizeContent(patch.content)

    // The database trigger bumps `version` and the optional version filter makes
    // the check-and-write atomic: a stale editor gets zero rows back (null).
    let query = this.client.from("documents").update(update).eq("id", id)
    if (expectedVersion !== undefined) query = query.eq("version", expectedVersion)
    const { data, error } = await query.select(DOCUMENT_RETURNING).maybeSingle()
    if (error) throw error
    if (!data) return null
    return mapDocumentRecord(data as Omit<DocumentRow, "owner" | "shares">)
  }

  async deleteDocument(id: string): Promise<void> {
    const { error } = await this.client.from("documents").delete().eq("id", id)
    if (error) throw error
  }

  async listShares(documentId: string): Promise<DocumentShare[]> {
    const { data, error } = await this.client
      .from("document_shares")
      .select(SHARE_SELECT)
      .eq("document_id", documentId)
      .order("created_at", { ascending: true })
    if (error) throw error
    return ((data ?? []) as unknown as ShareRow[]).map(mapShare)
  }

  async getShareById(shareId: string): Promise<DocumentShare | null> {
    const { data, error } = await this.client
      .from("document_shares")
      .select(SHARE_SELECT)
      .eq("id", shareId)
      .maybeSingle()
    if (error) throw error
    return data ? mapShare(data as unknown as ShareRow) : null
  }

  async insertShare(input: InsertShareInput): Promise<DocumentShare> {
    const { data, error } = await this.client
      .from("document_shares")
      .insert({
        document_id: input.documentId,
        shared_with_user_id: input.userId,
        permission: input.permission,
      })
      .select("id")
      .single()
    if (error) {
      if (error.code === "23505") {
        throw new ConflictError("This person already has access to the document")
      }
      throw error
    }
    const share = await this.getShareById((data as { id: string }).id)
    if (!share) throw new NotFoundError("Share not found")
    return share
  }

  async deleteShare(shareId: string): Promise<void> {
    const { error } = await this.client.from("document_shares").delete().eq("id", shareId)
    if (error) throw error
  }

  async insertAttachment(input: InsertAttachmentInput): Promise<Attachment> {
    const { data, error } = await this.client
      .from("attachments")
      .insert({
        document_id: input.documentId,
        uploaded_by: input.uploadedBy,
        file_name: input.fileName,
        file_type: input.fileType,
        file_size: input.fileSize,
        storage_path: input.storagePath,
      })
      .select("id, document_id, uploaded_by, file_name, file_type, file_size, storage_path, created_at")
      .single()
    if (error) throw error
    return mapAttachment(data as AttachmentRow)
  }

  async listAttachmentPaths(documentId: string): Promise<string[]> {
    const { data, error } = await this.client
      .from("attachments")
      .select("storage_path")
      .eq("document_id", documentId)
    if (error) throw error
    return ((data ?? []) as Array<{ storage_path: string }>).map((row) => row.storage_path)
  }
}

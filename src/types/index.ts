import type { JSONContent } from "@tiptap/core"

export type SharePermission = "viewer" | "editor"
export type DocumentRole = "owner" | SharePermission
export type AuthMode = "demo" | "supabase"

export interface Profile {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
  createdAt: string
}

export type AuthUser = Profile

export interface DocumentRecord {
  id: string
  title: string
  content: JSONContent
  ownerId: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface DocumentSummary {
  id: string
  title: string
  excerpt: string
  ownerId: string
  owner: Pick<Profile, "id" | "email" | "fullName" | "avatarUrl">
  role: DocumentRole
  createdAt: string
  updatedAt: string
  version: number
}

export interface DocumentDetail extends DocumentSummary {
  content: JSONContent
}

export interface DocumentShare {
  id: string
  documentId: string
  userId: string
  email: string
  fullName: string
  avatarUrl: string | null
  permission: SharePermission
  createdAt: string
}

export interface Attachment {
  id: string
  documentId: string
  uploadedBy: string
  fileName: string
  fileType: string
  fileSize: number
  storagePath: string
  createdAt: string
}

export interface ApiErrorDetails {
  currentVersion?: number
  updatedAt?: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    fieldErrors?: Record<string, string[]>
    details?: ApiErrorDetails
  }
}

export interface ApiSuccessBody<T> {
  data: T
}

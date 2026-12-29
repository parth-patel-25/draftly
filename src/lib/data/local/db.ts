import { mkdirSync } from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

import { DEMO_USERS } from "@/lib/constants"
import { DEMO_SEED_DOCUMENTS, DEMO_SEED_SHARES } from "@/lib/seed/documents"

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents(owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS document_shares (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  shared_with_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
  created_at TEXT NOT NULL,
  UNIQUE (document_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS document_shares_recipient_idx
  ON document_shares(shared_with_user_id, document_id);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size >= 0),
  storage_path TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS attachments_document_idx ON attachments(document_id);
`

function isoHoursAgo(now: number, hours: number): string {
  return new Date(now - hours * 60 * 60 * 1000).toISOString()
}

export function seedDatabase(db: DatabaseSync, now = Date.now()): void {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM profiles").get() as
    | { count: number }
    | undefined
  if (existing && existing.count > 0) return

  const createdAt = isoHoursAgo(now, 24 * 30)
  const insertProfile = db.prepare(
    "INSERT INTO profiles (id, email, full_name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?)"
  )
  const insertDocument = db.prepare(
    "INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  )
  const insertShare = db.prepare(
    "INSERT INTO document_shares (id, document_id, shared_with_user_id, permission, created_at) VALUES (?, ?, ?, ?, ?)"
  )

  db.exec("BEGIN")
  try {
    for (const user of DEMO_USERS) {
      insertProfile.run(user.id, user.email, user.fullName, user.avatarUrl, createdAt)
    }
    for (const document of DEMO_SEED_DOCUMENTS) {
      const updatedAt = isoHoursAgo(now, document.hoursAgo)
      const docCreatedAt = isoHoursAgo(now, document.hoursAgo + 48)
      insertDocument.run(
        document.id,
        document.title,
        JSON.stringify(document.content),
        document.ownerId,
        docCreatedAt,
        updatedAt
      )
    }
    for (const share of DEMO_SEED_SHARES) {
      insertShare.run(
        share.id,
        share.documentId,
        share.userId,
        share.permission,
        isoHoursAgo(now, share.hoursAgo)
      )
    }
    db.exec("COMMIT")
  } catch (error) {
    db.exec("ROLLBACK")
    throw error
  }
}

export function openLocalDatabase(dbPath: string, seed = true): DatabaseSync {
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true })
  }
  const db = new DatabaseSync(dbPath)
  db.exec("PRAGMA foreign_keys = ON")
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL")
  }
  db.exec(SCHEMA)
  ensureDocumentVersionColumn(db)
  if (seed) seedDatabase(db)
  return db
}

/** Adds the optimistic-concurrency `version` column to databases created before it existed. */
function ensureDocumentVersionColumn(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(documents)").all() as Array<{ name: string }>
  if (!columns.some((column) => column.name === "version")) {
    db.exec("ALTER TABLE documents ADD COLUMN version INTEGER NOT NULL DEFAULT 1")
  }
}

export function resolveDefaultDbPath(): string {
  return process.env.DRAFTLY_DB_PATH ?? path.join(process.cwd(), "data", "draftly.db")
}

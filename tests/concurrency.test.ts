import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { VersionConflictError } from "@/lib/data/errors"
import { openLocalDatabase } from "@/lib/data/local/db"
import {
  createDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from "@/lib/documents/service"
import { shareDocument } from "@/lib/sharing/service"
import { createTestContext, type TestContext } from "./helpers"

const parthContent = {
  type: "doc" as const,
  content: [{ type: "paragraph", content: [{ type: "text", text: "Parth's paragraph" }] }],
}
const alexContent = {
  type: "doc" as const,
  content: [{ type: "paragraph", content: [{ type: "text", text: "Alex's paragraph" }] }],
}

describe("optimistic concurrency for collaborative editing", () => {
  let ctx: TestContext

  beforeEach(async () => {
    ctx = await createTestContext()
  })

  afterEach(() => {
    ctx.repository.close()
  })

  async function sharedDocument() {
    const { repository, parth, alex } = ctx
    const document = await createDocument(parth, repository, { title: "Shared draft" })
    await shareDocument(parth, document.id, { email: alex.email, permission: "editor" }, repository)
    return document
  }

  it("rejects a stale save instead of overwriting another editor's work", async () => {
    const { repository, parth, alex } = ctx
    const document = await sharedDocument()
    expect(document.version).toBe(1)

    const parthSaw = await getDocument(parth, document.id, repository)
    const alexSaw = await getDocument(alex, document.id, repository)
    expect(parthSaw.version).toBe(1)
    expect(alexSaw.version).toBe(1)

    // Parth saves first, based on version 1 → version 2.
    const first = await updateDocument(parth, repository, document.id, {
      content: parthContent,
      baseVersion: 1,
    })
    expect(first.version).toBe(2)
    expect(first.content).toEqual(parthContent)

    // Alex is still editing the version-1 snapshot. The stale write is rejected.
    let conflict: unknown
    try {
      await updateDocument(alex, repository, document.id, {
        content: alexContent,
        baseVersion: 1,
      })
    } catch (error) {
      conflict = error
    }
    expect(conflict).toBeInstanceOf(VersionConflictError)
    expect((conflict as VersionConflictError).status).toBe(409)
    expect((conflict as VersionConflictError).code).toBe("VERSION_CONFLICT")
    expect((conflict as VersionConflictError).details).toEqual({
      currentVersion: 2,
      updatedAt: first.updatedAt,
    })

    // Parth's saved content is untouched by the rejected write.
    const afterConflict = await getDocument(alex, document.id, repository)
    expect(afterConflict.version).toBe(2)
    expect(afterConflict.content).toEqual(parthContent)

    // After reloading the latest version, Alex can save on top of it.
    const retried = await updateDocument(alex, repository, document.id, {
      content: alexContent,
      baseVersion: afterConflict.version,
    })
    expect(retried.version).toBe(3)
    expect(retried.content).toEqual(alexContent)

    // A viewer is rejected by authorization before any version comparison.
    const mayaShare = await shareDocument(
      parth,
      document.id,
      { email: ctx.maya.email, permission: "viewer" },
      repository
    )
    expect(mayaShare.permission).toBe("viewer")
    await expect(
      updateDocument(ctx.maya, repository, document.id, { title: "Nope", baseVersion: 3 })
    ).rejects.not.toBeInstanceOf(VersionConflictError)
  })

  it("bumps the version on every write and exposes it in document lists", async () => {
    const { repository, parth } = ctx
    const created = await createDocument(parth, repository, { title: "Versioned" })
    expect(created.version).toBe(1)

    const titled = await updateDocument(parth, repository, created.id, {
      title: "Versioned v2",
      baseVersion: 1,
    })
    expect(titled.version).toBe(2)

    const contentOnly = await updateDocument(parth, repository, created.id, {
      content: parthContent,
      baseVersion: 2,
    })
    expect(contentOnly.version).toBe(3)
    expect(contentOnly.title).toBe("Versioned v2")

    // Unconditional writes (no baseVersion) still work for scripts/simple clients.
    const legacy = await updateDocument(parth, repository, created.id, { title: "Versioned v4" })
    expect(legacy.version).toBe(4)

    const listed = (await listDocuments(parth, repository)).find((doc) => doc.id === created.id)
    expect(listed?.version).toBe(4)

    // A wrong/future base version is a conflict, never a silent write.
    await expect(
      updateDocument(parth, repository, created.id, { title: "Wrong base", baseVersion: 99 })
    ).rejects.toBeInstanceOf(VersionConflictError)
    const latest = await getDocument(parth, created.id, repository)
    expect(latest.version).toBe(4)
    expect(latest.title).toBe("Versioned v4")
  })

  it("adds the version column when opening a database created before concurrency existed", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "draftly-version-"))
    const dbPath = path.join(dir, "legacy.db")
    try {
      const legacy = new DatabaseSync(dbPath)
      legacy.exec(`
        CREATE TABLE documents (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          owner_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `)
      legacy.close()

      const migrated = openLocalDatabase(dbPath, false)
      const columns = migrated.prepare("PRAGMA table_info(documents)").all() as Array<{
        name: string
      }>
      expect(columns.some((column) => column.name === "version")).toBe(true)
      migrated.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

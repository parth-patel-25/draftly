import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/data/errors"
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from "@/lib/documents/service"
import { listShares, revokeShare, shareDocument } from "@/lib/sharing/service"
import { createTestContext, type TestContext } from "./helpers"

describe("document sharing and permissions", () => {
  let ctx: TestContext

  beforeEach(async () => {
    ctx = await createTestContext()
  })

  afterEach(() => {
    ctx.repository.close()
  })

  it("enforces viewer, editor, owner, and outsider boundaries end to end", async () => {
    const { repository, parth, alex, maya } = ctx
    const document = await createDocument(parth, repository, { title: "Team brief" })

    // Outsiders cannot read a document they were not invited to.
    await expect(getDocument(maya, document.id, repository)).rejects.toBeInstanceOf(NotFoundError)
    expect(await listDocuments(maya, repository)).not.toContainEqual(
      expect.objectContaining({ id: document.id })
    )

    // Owner can share as viewer.
    const viewerShare = await shareDocument(
      parth,
      document.id,
      { email: "ALEX@draftly.demo", permission: "viewer" },
      repository
    )
    expect(viewerShare.permission).toBe("viewer")
    expect(viewerShare.email).toBe("alex@draftly.demo")

    // Recipient sees the document under their accessible documents.
    const alexDocuments = await listDocuments(alex, repository)
    expect(alexDocuments).toContainEqual(
      expect.objectContaining({ id: document.id, role: "viewer" })
    )

    // Viewers can read but cannot modify or delete.
    const viewerCopy = await getDocument(alex, document.id, repository)
    expect(viewerCopy.role).toBe("viewer")
    await expect(
      updateDocument(alex, repository, document.id, { title: "Hijacked" })
    ).rejects.toBeInstanceOf(ForbiddenError)
    await expect(deleteDocument(alex, repository, document.id)).rejects.toBeInstanceOf(
      ForbiddenError
    )

    // Duplicate invites and self-invites are rejected.
    await expect(
      shareDocument(parth, document.id, { email: alex.email, permission: "editor" }, repository)
    ).rejects.toBeInstanceOf(ConflictError)
    await expect(
      shareDocument(parth, document.id, { email: parth.email, permission: "editor" }, repository)
    ).rejects.toBeInstanceOf(BadRequestError)
    await expect(
      shareDocument(parth, document.id, { email: "nobody@draftly.demo", permission: "viewer" }, repository)
    ).rejects.toBeInstanceOf(NotFoundError)

    // Owner revokes, re-invites as editor.
    await revokeShare(parth, document.id, viewerShare.id, repository)
    await expect(getDocument(alex, document.id, repository)).rejects.toBeInstanceOf(NotFoundError)

    const editorShare = await shareDocument(
      parth,
      document.id,
      { email: alex.email, permission: "editor" },
      repository
    )

    // Editors can edit, but cannot manage sharing or delete.
    const edited = await updateDocument(alex, repository, document.id, {
      title: "Team brief — revised",
    })
    expect(edited.title).toBe("Team brief — revised")
    expect(edited.role).toBe("editor")
    await expect(listShares(alex, document.id, repository)).rejects.toBeInstanceOf(ForbiddenError)
    await expect(
      shareDocument(alex, document.id, { email: maya.email, permission: "viewer" }, repository)
    ).rejects.toBeInstanceOf(ForbiddenError)
    await expect(
      revokeShare(alex, document.id, editorShare.id, repository)
    ).rejects.toBeInstanceOf(ForbiddenError)
    await expect(deleteDocument(alex, repository, document.id)).rejects.toBeInstanceOf(
      ForbiddenError
    )

    // Only the owner sees the collaborator list and can revoke access.
    const shares = await listShares(parth, document.id, repository)
    expect(shares).toHaveLength(1)
    expect(shares[0]?.userId).toBe(alex.id)
    await revokeShare(parth, document.id, editorShare.id, repository)
    await expect(getDocument(alex, document.id, repository)).rejects.toBeInstanceOf(NotFoundError)

    // A share cannot be revoked through a different document's route.
    const secondShare = await shareDocument(
      parth,
      document.id,
      { email: alex.email, permission: "viewer" },
      repository
    )
    const otherDocument = await createDocument(parth, repository, { title: "Other" })
    await expect(
      revokeShare(parth, otherDocument.id, secondShare.id, repository)
    ).rejects.toBeInstanceOf(NotFoundError)

    // Owner can delete, after which the document is gone for everyone.
    await deleteDocument(parth, repository, document.id)
    await expect(getDocument(parth, document.id, repository)).rejects.toBeInstanceOf(NotFoundError)
  })

  it("persists rich-text formatting through save and reopen", async () => {
    const { repository, parth } = ctx
    const richContent = {
      type: "doc" as const,
      content: [
        {
          type: "heading",
          attrs: { level: 2, textAlign: "center" },
          content: [{ type: "text", text: "A formatted heading" }],
        },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Bold", marks: [{ type: "bold" }] },
            { type: "text", text: " and " },
            { type: "text", text: "italic", marks: [{ type: "italic" }] },
            { type: "text", text: " and " },
            { type: "text", text: "underlined", marks: [{ type: "underline" }] },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "First bullet" }] }],
            },
          ],
        },
        {
          type: "orderedList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "First step" }] }],
            },
          ],
        },
      ],
    }

    const created = await createDocument(parth, repository, {
      title: "Formatting check",
      content: richContent,
    })
    const reopened = await getDocument(parth, created.id, repository)

    expect(reopened.content).toEqual(richContent)
    expect(reopened.excerpt).toContain("A formatted heading")
    expect(reopened.excerpt).toContain("Bold and italic and underlined")

    const updated = await updateDocument(parth, repository, created.id, {
      title: "Formatting check — updated",
      content: richContent,
    })
    expect(updated.title).toBe("Formatting check — updated")
    expect(updated.content).toEqual(richContent)
  })

  it("keeps empty documents valid and assigns sensible defaults", async () => {
    const { repository, parth } = ctx
    const created = await createDocument(parth, repository, {})
    expect(created.title).toBe("Untitled document")
    expect(created.role).toBe("owner")
    expect(created.excerpt).toBe("")
    expect(created.content).toEqual({ type: "doc", content: [{ type: "paragraph" }] })

    // Seed data gives Parth both owned and shared documents.
    const documents = await listDocuments(parth, repository)
    expect(documents.some((document) => document.role === "owner")).toBe(true)
    expect(documents.some((document) => document.role === "editor")).toBe(true)
    expect(documents.some((document) => document.role === "viewer")).toBe(true)
  })
})

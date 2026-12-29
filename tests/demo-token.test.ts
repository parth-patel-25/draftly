import { describe, expect, it } from "vitest"

import { createDemoToken, verifyDemoToken } from "@/lib/auth/demo-token"
import { loginSchema, shareDocumentSchema, updateDocumentSchema } from "@/lib/validations"

describe("demo session tokens", () => {
  const secret = "test-secret"

  it("round-trips a valid token and rejects tampering or expiry", () => {
    const nowMs = 1_700_000_000_000
    const token = createDemoToken("user-123", { secret, nowMs, ttlSeconds: 60 })
    expect(verifyDemoToken(token, { secret, nowMs })).toBe("user-123")

    const [payload, signature] = token.split(".")
    expect(verifyDemoToken(`${payload}.${signature}x`, { secret, nowMs })).toBeNull()
    expect(
      verifyDemoToken(token, { secret, nowMs: nowMs + 61_000 })
    ).toBeNull()
    expect(verifyDemoToken(token, { secret: "wrong-secret", nowMs })).toBeNull()
    expect(verifyDemoToken("not-a-token", { secret, nowMs })).toBeNull()
  })
})

describe("request validation schemas", () => {
  it("rejects invalid shares, logins, and empty updates", () => {
    expect(shareDocumentSchema.safeParse({ email: "not-an-email", permission: "viewer" }).success).toBe(
      false
    )
    expect(shareDocumentSchema.safeParse({ email: "alex@draftly.demo", permission: "owner" }).success).toBe(
      false
    )
    expect(loginSchema.safeParse({ email: "alex@draftly.demo", password: "" }).success).toBe(false)
    expect(updateDocumentSchema.safeParse({}).success).toBe(false)
    expect(
      updateDocumentSchema.safeParse({ content: { type: "paragraph" } }).success
    ).toBe(false)
  })

  it("normalizes share emails and accepts valid Tiptap content", () => {
    const share = shareDocumentSchema.parse({
      email: "  Alex@Draftly.Demo ",
      permission: "editor",
    })
    expect(share.email).toBe("alex@draftly.demo")

    const update = updateDocumentSchema.parse({
      title: "  A tighter title  ",
      content: { type: "doc", content: [{ type: "paragraph" }] },
    })
    expect(update.title).toBe("A tighter title")
  })
})

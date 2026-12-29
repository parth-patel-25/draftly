import { createHmac, timingSafeEqual } from "node:crypto"

const DEV_FALLBACK_SECRET = "draftly-local-demo-secret-not-for-production"

/**
 * The demo flow is intentionally passwordless: it exists so reviewers can switch
 * between seeded accounts without external services. Tokens are still signed so
 * a visitor cannot mint an arbitrary profile id. Production deployments must set
 * DEMO_SESSION_SECRET and opt in with DRAFTLY_DEMO_MODE=true.
 */
export function getDemoSecret(): string | null {
  const configured = process.env.DEMO_SESSION_SECRET?.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === "production") return null
  return DEV_FALLBACK_SECRET
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

export function createDemoToken(
  userId: string,
  options: { nowMs?: number; ttlSeconds?: number; secret?: string } = {}
): string {
  const secret = options.secret ?? getDemoSecret()
  if (!secret) {
    throw new Error("DEMO_SESSION_SECRET must be configured in production demo mode")
  }
  const nowMs = options.nowMs ?? Date.now()
  const ttlSeconds = options.ttlSeconds ?? 60 * 60 * 24 * 7
  const expiresAt = Math.floor(nowMs / 1000) + ttlSeconds
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp: expiresAt })).toString("base64url")
  return `${payload}.${sign(payload, secret)}`
}

export function verifyDemoToken(
  token: string | undefined,
  options: { nowMs?: number; secret?: string } = {}
): string | null {
  if (!token) return null
  const secret = options.secret ?? getDemoSecret()
  if (!secret) return null

  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null

  const expected = sign(payload, secret)
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length) return null
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return null

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: unknown
      exp?: unknown
    }
    if (typeof parsed.sub !== "string" || typeof parsed.exp !== "number") return null
    const nowSeconds = Math.floor((options.nowMs ?? Date.now()) / 1000)
    if (parsed.exp <= nowSeconds) return null
    return parsed.sub
  } catch {
    return null
  }
}

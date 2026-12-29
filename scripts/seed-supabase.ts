import { existsSync } from "node:fs"

import { createClient } from "@supabase/supabase-js"

import { DEMO_USERS } from "../src/lib/constants"
import { DEMO_SEED_DOCUMENTS, DEMO_SEED_SHARES } from "../src/lib/seed/documents"

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Add them to .env.local before seeding."
  )
  process.exit(1)
}

const password = process.env.DRAFTLY_DEMO_PASSWORD || "draftly-demo-2026"
const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const localToSupabaseUser = new Map<string, string>()

async function findAuthUserByEmail(email: string) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (error) throw error
  return data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase()) ?? null
}

async function seedUsers() {
  for (const demo of DEMO_USERS) {
    let authUser = await findAuthUserByEmail(demo.email)
    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email: demo.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: demo.fullName },
      })
      if (error || !data.user) {
        throw error ?? new Error(`Could not create ${demo.email}`)
      }
      authUser = data.user
      console.log(`created auth user ${demo.email}`)
    } else {
      console.log(`auth user already exists ${demo.email}`)
    }

    localToSupabaseUser.set(demo.id, authUser.id)
    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: authUser.id,
        email: demo.email,
        full_name: demo.fullName,
        avatar_url: demo.avatarUrl,
      },
      { onConflict: "id" }
    )
    if (profileError) throw profileError
  }
}

async function seedDocuments() {
  const now = Date.now()
  for (const document of DEMO_SEED_DOCUMENTS) {
    const ownerId = localToSupabaseUser.get(document.ownerId)
    if (!ownerId) throw new Error(`No Supabase user mapped for ${document.ownerId}`)
    const updatedAt = new Date(now - document.hoursAgo * 60 * 60 * 1000).toISOString()
    const createdAt = new Date(now - (document.hoursAgo + 48) * 60 * 60 * 1000).toISOString()
    const { error } = await admin.from("documents").upsert(
      {
        id: document.id,
        title: document.title,
        content: document.content,
        owner_id: ownerId,
        created_at: createdAt,
        updated_at: updatedAt,
      },
      { onConflict: "id" }
    )
    if (error) throw error
  }

  for (const share of DEMO_SEED_SHARES) {
    const userId = localToSupabaseUser.get(share.userId)
    if (!userId) throw new Error(`No Supabase user mapped for ${share.userId}`)
    const createdAt = new Date(now - share.hoursAgo * 60 * 60 * 1000).toISOString()
    const { error } = await admin.from("document_shares").upsert(
      {
        id: share.id,
        document_id: share.documentId,
        shared_with_user_id: userId,
        permission: share.permission,
        created_at: createdAt,
      },
      { onConflict: "id" }
    )
    if (error) throw error
  }
}

async function main() {
  await seedUsers()
  await seedDocuments()
  console.log(
    `Seeded ${DEMO_USERS.length} users, ${DEMO_SEED_DOCUMENTS.length} documents, and ${DEMO_SEED_SHARES.length} shares.`
  )
  console.log(`Demo password: ${password}`)
}

main().catch((error: unknown) => {
  console.error("Supabase seed failed:", error)
  process.exit(1)
})

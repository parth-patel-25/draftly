import type { DraftlyRepository } from "@/lib/data/repository"
import { LocalRepository } from "@/lib/data/local/local-repository"
import { resolveDefaultDbPath } from "@/lib/data/local/db"
import { SupabaseRepository } from "@/lib/data/supabase/supabase-repository"
import { getAuthMode } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

type RepoGlobal = typeof globalThis & {
  __draftlyLocalRepos?: Map<string, LocalRepository>
}

const repoGlobal = globalThis as RepoGlobal

export function getLocalRepository(dbPath = resolveDefaultDbPath()): LocalRepository {
  repoGlobal.__draftlyLocalRepos ??= new Map()
  const key = dbPath
  const existing = repoGlobal.__draftlyLocalRepos.get(key)
  if (existing) return existing
  const repository = new LocalRepository(dbPath)
  repoGlobal.__draftlyLocalRepos.set(key, repository)
  return repository
}

export async function getRepository(): Promise<DraftlyRepository> {
  if (getAuthMode() === "supabase") {
    return new SupabaseRepository(await createSupabaseServerClient())
  }
  return getLocalRepository()
}

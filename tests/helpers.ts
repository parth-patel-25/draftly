import { LocalRepository } from "@/lib/data/local/local-repository"
import type { Profile } from "@/types"

export const PARTH_ID = "11111111-1111-4111-8111-111111111111"
export const ALEX_ID = "22222222-2222-4222-8222-222222222222"
export const MAYA_ID = "33333333-3333-4333-8333-333333333333"

export interface TestContext {
  repository: LocalRepository
  parth: Profile
  alex: Profile
  maya: Profile
}

export async function createTestContext(): Promise<TestContext> {
  const repository = new LocalRepository(":memory:")
  const parth = await repository.getProfileById(PARTH_ID)
  const alex = await repository.getProfileById(ALEX_ID)
  const maya = await repository.getProfileById(MAYA_ID)
  if (!parth || !alex || !maya) throw new Error("Seed profiles missing")
  return { repository, parth, alex, maya }
}

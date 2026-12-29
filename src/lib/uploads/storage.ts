import { mkdir, unlink, writeFile } from "node:fs/promises"
import path from "node:path"

import { createLogger } from "@/lib/logger"
import { getAuthMode, getStorageBucket } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

const log = createLogger("Uploads")

export function getLocalUploadDir(): string {
  return path.join(process.cwd(), "data", "uploads")
}

function safeObjectKey(fileName: string): string {
  const extension = path.extname(fileName).toLowerCase()
  const base =
    fileName
      .slice(0, fileName.length - extension.length)
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "upload"
  return `${crypto.randomUUID()}-${base}${extension}`
}

export async function storeUploadedFile(input: {
  userId: string
  fileName: string
  contentType: string
  bytes: Uint8Array
}): Promise<{ storagePath: string }> {
  const key = safeObjectKey(input.fileName)

  if (getAuthMode() === "supabase") {
    const supabase = await createSupabaseServerClient()
    const objectPath = `${input.userId}/${key}`
    const { error } = await supabase.storage
      .from(getStorageBucket())
      .upload(objectPath, input.bytes, { contentType: input.contentType, upsert: false })
    if (error) {
      log.error("Supabase storage upload failed", error)
      throw new Error("Could not store the uploaded file")
    }
    return { storagePath: objectPath }
  }

  const directory = getLocalUploadDir()
  await mkdir(directory, { recursive: true })
  const absolutePath = path.join(directory, key)
  await writeFile(absolutePath, input.bytes)
  return { storagePath: path.relative(process.cwd(), absolutePath) }
}

export async function deleteStoredAttachments(storagePaths: string[]): Promise<void> {
  if (storagePaths.length === 0) return

  if (getAuthMode() === "supabase") {
    try {
      const supabase = await createSupabaseServerClient()
      const { error } = await supabase.storage.from(getStorageBucket()).remove(storagePaths)
      if (error) log.warn("Could not remove attachment objects from storage", error)
    } catch (error) {
      log.warn("Could not remove attachment objects from storage", error)
    }
    return
  }

  const uploadDir = path.resolve(getLocalUploadDir())
  for (const storagePath of storagePaths) {
    const absolutePath = path.resolve(/* turbopackIgnore: true */ process.cwd(), storagePath)
    if (!absolutePath.startsWith(`${uploadDir}${path.sep}`)) continue
    try {
      await unlink(absolutePath)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        log.warn("Could not remove local attachment", error)
      }
    }
  }
}

import { z } from "zod"

import { MAX_CONTENT_BYTES, MAX_TITLE_LENGTH } from "@/lib/constants"

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Give your document a title")
  .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer`)

/**
 * Tiptap documents are recursive JSON trees. We validate the stable envelope
 * strictly and bound the serialized size, while leaving node attrs extensible.
 */
export const tiptapContentSchema = z
  .looseObject({
    type: z.literal("doc", { error: "Content must be a Tiptap document" }),
    content: z.array(z.looseObject({ type: z.string().min(1) })).optional(),
  })
  .refine((value) => {
    try {
      return new TextEncoder().encode(JSON.stringify(value)).length <= MAX_CONTENT_BYTES
    } catch {
      return false
    }
  }, `Document content must be smaller than ${(MAX_CONTENT_BYTES / 1_000_000).toFixed(1)} MB`)

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
  content: tiptapContentSchema.optional(),
})

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: tiptapContentSchema.optional(),
    /**
     * Version the editor loaded. When present, the write only succeeds if the
     * document is still at that version; otherwise the server answers 409 so
     * concurrent edits are never silently overwritten.
     */
    baseVersion: z
      .number({ error: "baseVersion must be a number" })
      .int("baseVersion must be a whole number")
      .min(1, "baseVersion must be at least 1")
      .optional(),
  })
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: "Provide a title or content to update",
  })

export const renameDocumentSchema = z.object({
  title: titleSchema,
})

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>
export type RenameDocumentInput = z.infer<typeof renameDocumentSchema>

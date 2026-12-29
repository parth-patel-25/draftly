import type { JSONContent } from "@tiptap/core"
import mammoth from "mammoth"

import { htmlToTiptap } from "@/lib/imports/html"

// Imported images are not embedded in the document model; skip them so mammoth
// never base64-encodes large assets into the intermediate HTML.
const ignoreImages = mammoth.images.imgElement(() => Promise.resolve({ src: "" }))

export async function parseDocxToTiptap(bytes: Uint8Array): Promise<JSONContent> {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const result = await mammoth.convertToHtml({ buffer }, { convertImage: ignoreImages })
  return htmlToTiptap(result.value)
}

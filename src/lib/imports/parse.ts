import type { JSONContent } from "@tiptap/core"

import { BadRequestError } from "@/lib/data/errors"
import { parseDocxToTiptap } from "@/lib/imports/docx"
import { parseMarkdownToTiptap } from "@/lib/imports/markdown"
import { parsePlainTextToTiptap } from "@/lib/imports/plain-text"
import {
  getImportContentType,
  titleFromFileName,
  validateImportFile,
  type ImportExtension,
} from "@/lib/imports/validate-file"

export interface ParsedImport {
  title: string
  content: JSONContent
  extension: ImportExtension
  contentType: string
}

function hasTextContent(node: JSONContent): boolean {
  if (node.type === "text") return Boolean(node.text && node.text.trim().length > 0)
  return (node.content ?? []).some(hasTextContent)
}

function decodeUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\u0000/g, "")
  } catch {
    throw new BadRequestError("That file isn’t readable UTF-8 text. Re-save it and try again.")
  }
}

export async function parseImportFile(fileName: string, bytes: Uint8Array): Promise<ParsedImport> {
  const validation = validateImportFile({ name: fileName, size: bytes.byteLength })
  if (!validation.ok) throw new BadRequestError(validation.message)
  const { extension } = validation

  let content: JSONContent
  if (extension === ".docx") {
    try {
      content = await parseDocxToTiptap(bytes)
    } catch {
      throw new BadRequestError(
        "We couldn’t read that DOCX file. Try re-saving it from Word or Google Docs, then upload again."
      )
    }
  } else {
    const text = decodeUtf8(bytes)
    content = extension === ".md" ? parseMarkdownToTiptap(text) : parsePlainTextToTiptap(text)
  }

  if (!hasTextContent(content)) {
    throw new BadRequestError("We couldn’t find any text to import in that file.")
  }

  return {
    title: titleFromFileName(fileName),
    content,
    extension,
    contentType: getImportContentType(extension),
  }
}

import type { JSONContent } from "@tiptap/core"

export const EMPTY_DOCUMENT_CONTENT: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
}

export function normalizeContent(content: JSONContent | null | undefined): JSONContent {
  if (content && content.type === "doc" && Array.isArray(content.content)) {
    return content
  }
  return EMPTY_DOCUMENT_CONTENT
}

export function collectText(node: JSONContent | null | undefined): string {
  if (!node) return ""
  if (typeof node.text === "string") return node.text
  if (node.type === "hardBreak") return " "
  if (!Array.isArray(node.content)) return ""
  return node.content
    .map((child) => collectText(child))
    .filter(Boolean)
    .join(" ")
}

export function extractText(content: JSONContent | null | undefined): string {
  return collectText(content).replace(/\s+/g, " ").trim()
}

export function makeExcerpt(content: JSONContent | null | undefined, maxLength = 150): string {
  const text = extractText(content)
  if (text.length <= maxLength) return text
  const clipped = text.slice(0, maxLength)
  const lastSpace = clipped.lastIndexOf(" ")
  return `${(lastSpace > 80 ? clipped.slice(0, lastSpace) : clipped).trimEnd()}…`
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export function isEmptyContent(content: JSONContent): boolean {
  if (!Array.isArray(content.content) || content.content.length === 0) return true
  return extractText(content).length === 0 && !JSON.stringify(content).includes('"type":"image"')
}

import type { JSONContent } from "@tiptap/core"

/**
 * Plain text keeps the author's paragraph breaks: blank lines start a new
 * paragraph, single line breaks become soft breaks inside the same paragraph.
 */
export function parsePlainTextToTiptap(input: string): JSONContent {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  const blocks = text
    .split(/\n[ \t]*\n+/)
    .map((block) => block.replace(/^[ \t]+|[ \t]+$/g, ""))
    .filter((block) => block.length > 0)

  if (blocks.length === 0) {
    return { type: "doc", content: [{ type: "paragraph" }] }
  }

  const content: JSONContent[] = blocks.map((block) => {
    const lines = block.split("\n")
    const inline: JSONContent[] = []
    lines.forEach((line, index) => {
      if (index > 0) inline.push({ type: "hardBreak" })
      const trimmed = line.trim()
      if (trimmed.length > 0) inline.push({ type: "text", text: trimmed })
    })
    return inline.length > 0 ? { type: "paragraph", content: inline } : { type: "paragraph" }
  })

  return { type: "doc", content }
}

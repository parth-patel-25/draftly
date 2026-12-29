import type { JSONContent } from "@tiptap/core"

type MarkName = "bold" | "italic" | "underline" | "strike" | "code"

export function text(value: string, marks: MarkName[] = []): JSONContent {
  return {
    type: "text",
    text: value,
    ...(marks.length > 0
      ? { marks: marks.map((type) => ({ type })) }
      : {}),
  }
}

export function paragraph(...content: JSONContent[]): JSONContent {
  return {
    type: "paragraph",
    ...(content.length > 0 ? { content } : {}),
  }
}

export function heading(
  level: 1 | 2 | 3 | 4,
  ...content: JSONContent[]
): JSONContent {
  return {
    type: "heading",
    attrs: { level },
    ...(content.length > 0 ? { content } : {}),
  }
}

export function listItem(...blocks: JSONContent[]): JSONContent {
  return { type: "listItem", content: blocks }
}

export function bulletList(...items: JSONContent[][]): JSONContent {
  return {
    type: "bulletList",
    content: items.map((blocks) => listItem(...blocks)),
  }
}

export function orderedList(...items: JSONContent[][]): JSONContent {
  return {
    type: "orderedList",
    content: items.map((blocks) => listItem(...blocks)),
  }
}

export function blockquote(...content: JSONContent[]): JSONContent {
  return { type: "blockquote", content }
}

export function codeBlock(value: string): JSONContent {
  return {
    type: "codeBlock",
    content: value ? [text(value)] : undefined,
  }
}

export function doc(...content: JSONContent[]): JSONContent {
  return { type: "doc", content }
}

import type { JSONContent } from "@tiptap/core"

export type Mark = NonNullable<JSONContent["marks"]>[number]

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:"])

export function sanitizeHref(href: string | null | undefined): string | null {
  if (!href) return null
  const trimmed = href.trim()
  if (trimmed.startsWith("#")) return trimmed
  try {
    const url = new URL(trimmed)
    return ALLOWED_PROTOCOLS.has(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

export function linkMark(href: string): Mark {
  return {
    type: "link",
    attrs: { href, target: "_blank", rel: "noopener noreferrer nofollow" },
  }
}

export function withMark(marks: Mark[], mark: Mark): Mark[] {
  if (mark.type === "link") return [...marks.filter((entry) => entry.type !== "link"), mark]
  return marks.some((entry) => entry.type === mark.type) ? marks : [...marks, mark]
}

export function pushText(nodes: JSONContent[], text: string, marks: Mark[]) {
  if (!text) return
  nodes.push({
    type: "text",
    text,
    ...(marks.length > 0 ? { marks: marks.map((mark) => ({ ...mark })) } : {}),
  })
}

function mergeAdjacentText(nodes: JSONContent[]): JSONContent[] {
  const merged: JSONContent[] = []
  for (const node of nodes) {
    const previous = merged[merged.length - 1]
    if (
      previous &&
      previous.type === "text" &&
      node.type === "text" &&
      JSON.stringify(previous.marks ?? []) === JSON.stringify(node.marks ?? [])
    ) {
      previous.text = `${previous.text ?? ""}${node.text ?? ""}`
    } else {
      merged.push({ ...node, ...(node.marks ? { marks: [...node.marks] } : {}) })
    }
  }
  return merged
}

/** Collapse adjacent text runs and trim leading/trailing whitespace. */
export function trimInline(nodes: JSONContent[]): JSONContent[] {
  const result = mergeAdjacentText(nodes).filter(
    (node) => node.type !== "text" || (node.text ?? "").length > 0
  )
  const first = result[0]
  if (first?.type === "text") {
    first.text = (first.text ?? "").replace(/^\s+/, "")
    if (!first.text) result.shift()
  }
  const last = result[result.length - 1]
  if (last?.type === "text") {
    last.text = (last.text ?? "").replace(/\s+$/, "")
    if (!last.text) result.pop()
  }
  return result
}

export function paragraphFromInline(nodes: JSONContent[]): JSONContent {
  const inline = trimInline(nodes)
  return inline.length > 0 ? { type: "paragraph", content: inline } : { type: "paragraph" }
}

export function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim()
}

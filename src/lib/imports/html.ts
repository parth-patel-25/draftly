import type { JSONContent } from "@tiptap/core"
import { parseFragment, type DefaultTreeAdapterMap } from "parse5"

import {
  linkMark,
  paragraphFromInline,
  pushText,
  sanitizeHref,
  trimInline,
  withMark,
  type Mark,
} from "@/lib/imports/inline"

type Element = DefaultTreeAdapterMap["element"]
type ChildNode = DefaultTreeAdapterMap["childNode"]

const BLOCK_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "hr",
  "table",
  "div",
  "section",
  "article",
  "header",
  "footer",
  "main",
  "aside",
  "figure",
  "figcaption",
  "dl",
  "dt",
  "dd",
  "address",
  "center",
  "form",
  "fieldset",
  "nav",
  "body",
  "html",
  "template",
])

const SKIPPED_TAGS = new Set(["script", "style", "head", "meta", "link", "img", "iframe", "object"])

const CODE_TAGS = new Set(["code", "kbd", "samp", "tt", "var"])

function isElement(node: ChildNode): node is Element {
  return "tagName" in node
}

function isText(node: ChildNode): node is DefaultTreeAdapterMap["textNode"] {
  return node.nodeName === "#text"
}

function getAttr(element: Element, name: string): string | null {
  return element.attrs.find((attr) => attr.name === name)?.value ?? null
}

function textContent(node: ChildNode): string {
  if (isText(node)) return node.value
  if (!isElement(node)) return ""
  return node.childNodes.map(textContent).join("")
}

function inlineNodes(nodes: ChildNode[], marks: Mark[]): JSONContent[] {
  const result: JSONContent[] = []
  for (const node of nodes) {
    if (isText(node)) {
      pushText(result, node.value.replace(/[ \t\n\r\f]+/g, " "), marks)
      continue
    }
    if (!isElement(node)) continue

    const tag = node.tagName
    if (SKIPPED_TAGS.has(tag)) continue

    switch (tag) {
      case "strong":
      case "b":
        result.push(...inlineNodes(node.childNodes, withMark(marks, { type: "bold" })))
        break
      case "em":
      case "i":
        result.push(...inlineNodes(node.childNodes, withMark(marks, { type: "italic" })))
        break
      case "u":
      case "ins":
        result.push(...inlineNodes(node.childNodes, withMark(marks, { type: "underline" })))
        break
      case "s":
      case "strike":
      case "del":
        result.push(...inlineNodes(node.childNodes, withMark(marks, { type: "strike" })))
        break
      case "br":
        result.push({ type: "hardBreak" })
        break
      case "a": {
        const href = sanitizeHref(getAttr(node, "href"))
        const nextMarks = href ? withMark(marks, linkMark(href)) : marks
        result.push(...inlineNodes(node.childNodes, nextMarks))
        break
      }
      default: {
        if (CODE_TAGS.has(tag)) {
          pushText(result, textContent(node).replace(/\s+/g, " "), withMark(marks, { type: "code" }))
        } else {
          result.push(...inlineNodes(node.childNodes, marks))
        }
        break
      }
    }
  }
  return result
}

function listToNode(element: Element): JSONContent | null {
  const ordered = element.tagName === "ol"
  const items: JSONContent[] = []
  for (const child of element.childNodes) {
    if (!isElement(child) || child.tagName !== "li") continue
    const children = blockNodes(child.childNodes)
    items.push({
      type: "listItem",
      content: children.length > 0 ? children : [{ type: "paragraph" }],
    })
  }
  if (items.length === 0) return null

  if (ordered) {
    const start = Number(getAttr(element, "start"))
    return {
      type: "orderedList",
      ...(Number.isFinite(start) && start !== 1 ? { attrs: { start } } : {}),
      content: items,
    }
  }
  return { type: "bulletList", content: items }
}

function tableToBlocks(table: Element): JSONContent[] {
  const rows: Element[] = []
  const collectRows = (element: Element) => {
    for (const child of element.childNodes) {
      if (!isElement(child)) continue
      if (child.tagName === "tr") rows.push(child)
      else if (["thead", "tbody", "tfoot"].includes(child.tagName)) collectRows(child)
    }
  }
  collectRows(table)

  const blocks: JSONContent[] = []
  for (const row of rows) {
    const cells = row.childNodes.filter(
      (cell): cell is Element =>
        isElement(cell) && (cell.tagName === "td" || cell.tagName === "th")
    )
    const content: JSONContent[] = []
    cells.forEach((cell, index) => {
      if (index > 0) pushText(content, "  ·  ", [])
      content.push(...inlineNodes(cell.childNodes, []))
    })
    const inline = trimInline(content)
    if (inline.length > 0) blocks.push({ type: "paragraph", content: inline })
  }
  return blocks
}

function blockElement(element: Element): JSONContent[] {
  const tag = element.tagName

  if (/^h[1-6]$/.test(tag)) {
    const inline = trimInline(inlineNodes(element.childNodes, []))
    return [
      {
        type: "heading",
        attrs: { level: Math.min(3, Number(tag.slice(1))) },
        ...(inline.length > 0 ? { content: inline } : {}),
      },
    ]
  }

  switch (tag) {
    case "p": {
      const paragraph = paragraphFromInline(inlineNodes(element.childNodes, []))
      return paragraph.content && paragraph.content.length > 0 ? [paragraph] : []
    }
    case "ul":
    case "ol": {
      const list = listToNode(element)
      return list ? [list] : []
    }
    case "blockquote": {
      const children = blockNodes(element.childNodes)
      return children.length > 0 ? [{ type: "blockquote", content: children }] : []
    }
    case "pre": {
      const code = textContent(element).replace(/^\n/, "").replace(/\n$/, "")
      return [
        {
          type: "codeBlock",
          attrs: { language: null },
          ...(code ? { content: [{ type: "text", text: code }] } : {}),
        },
      ]
    }
    case "hr":
      return [{ type: "horizontalRule" }]
    case "table":
      return tableToBlocks(element)
    default:
      return blockNodes(element.childNodes)
  }
}

function blockNodes(nodes: ChildNode[]): JSONContent[] {
  const blocks: JSONContent[] = []
  let inlineRun: ChildNode[] = []

  const flushInline = () => {
    if (inlineRun.length === 0) return
    const paragraph = paragraphFromInline(inlineNodes(inlineRun, []))
    if (paragraph.content && paragraph.content.length > 0) blocks.push(paragraph)
    inlineRun = []
  }

  for (const node of nodes) {
    if (isElement(node) && BLOCK_TAGS.has(node.tagName)) {
      flushInline()
      blocks.push(...blockElement(node))
    } else if (isElement(node) && SKIPPED_TAGS.has(node.tagName)) {
      continue
    } else {
      inlineRun.push(node)
    }
  }
  flushInline()
  return blocks
}

/**
 * Converts the semantic HTML mammoth emits for .docx files into the editor's
 * Tiptap document model. Only schema-safe nodes and marks are produced.
 */
export function htmlToTiptap(html: string): JSONContent {
  const fragment = parseFragment(html)
  const content = blockNodes(fragment.childNodes)
  return {
    type: "doc",
    content: content.length > 0 ? content : [{ type: "paragraph" }],
  }
}

import type { JSONContent } from "@tiptap/core"
import { marked, type Token, type Tokens } from "marked"

import {
  linkMark,
  paragraphFromInline,
  pushText,
  sanitizeHref,
  stripHtml,
  trimInline,
  withMark,
  type Mark,
} from "@/lib/imports/inline"

function inlineTokens(tokens: Token[] | undefined, marks: Mark[] = []): JSONContent[] {
  const nodes: JSONContent[] = []
  for (const token of tokens ?? []) {
    switch (token.type) {
      case "text": {
        const textToken = token as Tokens.Text
        if (textToken.tokens && textToken.tokens.length > 0) {
          nodes.push(...inlineTokens(textToken.tokens, marks))
        } else {
          pushText(nodes, textToken.text, marks)
        }
        break
      }
      case "escape": {
        pushText(nodes, (token as Tokens.Escape).text, marks)
        break
      }
      case "strong": {
        nodes.push(...inlineTokens((token as Tokens.Strong).tokens, withMark(marks, { type: "bold" })))
        break
      }
      case "em": {
        nodes.push(...inlineTokens((token as Tokens.Em).tokens, withMark(marks, { type: "italic" })))
        break
      }
      case "del": {
        nodes.push(...inlineTokens((token as Tokens.Del).tokens, withMark(marks, { type: "strike" })))
        break
      }
      case "codespan": {
        pushText(nodes, (token as Tokens.Codespan).text, withMark(marks, { type: "code" }))
        break
      }
      case "br": {
        nodes.push({ type: "hardBreak" })
        break
      }
      case "link": {
        const linkToken = token as Tokens.Link
        const href = sanitizeHref(linkToken.href)
        const nextMarks = href ? withMark(marks, linkMark(href)) : marks
        nodes.push(...inlineTokens(linkToken.tokens, nextMarks))
        break
      }
      case "image": {
        const imageToken = token as Tokens.Image
        pushText(nodes, imageToken.text ? `[Image: ${imageToken.text}]` : "[Image]", marks)
        break
      }
      case "html": {
        pushText(nodes, stripHtml((token as Tokens.HTML).text), marks)
        break
      }
      case "url": {
        pushText(nodes, (token as Tokens.Generic).text ?? "", marks)
        break
      }
      default:
        break
    }
  }
  return nodes
}

function tableToBlocks(token: Tokens.Table): JSONContent[] {
  const rows = [token.header, ...token.rows]
  return rows
    .map((cells): JSONContent | null => {
      const content: JSONContent[] = []
      cells.forEach((cell, index) => {
        if (index > 0) pushText(content, "  ·  ", [])
        content.push(...inlineTokens(cell.tokens))
      })
      const inline = trimInline(content)
      return inline.length > 0 ? { type: "paragraph", content: inline } : null
    })
    .filter((node): node is JSONContent => node !== null)
}

function listItem(token: Tokens.ListItem): JSONContent {
  const children = blockTokens(token.tokens)
  if (children.length === 0) {
    const inline = trimInline(inlineTokens(token.tokens))
    return { type: "listItem", content: [paragraphFromInline(inline)] }
  }
  return { type: "listItem", content: children }
}

function blockTokens(tokens: Token[] | undefined): JSONContent[] {
  const nodes: JSONContent[] = []
  for (const token of tokens ?? []) {
    switch (token.type) {
      case "space":
      case "def":
      case "checkbox":
        break
      case "heading": {
        const heading = token as Tokens.Heading
        const inline = trimInline(inlineTokens(heading.tokens))
        nodes.push({
          type: "heading",
          attrs: { level: Math.min(3, Math.max(1, heading.depth)) },
          ...(inline.length > 0 ? { content: inline } : {}),
        })
        break
      }
      case "paragraph": {
        nodes.push(paragraphFromInline(inlineTokens((token as Tokens.Paragraph).tokens)))
        break
      }
      case "text": {
        const textToken = token as Tokens.Text
        const inline = trimInline(inlineTokens(textToken.tokens ?? [token]))
        if (inline.length > 0) nodes.push({ type: "paragraph", content: inline })
        break
      }
      case "blockquote": {
        const children = blockTokens((token as Tokens.Blockquote).tokens)
        if (children.length > 0) nodes.push({ type: "blockquote", content: children })
        break
      }
      case "code": {
        const code = token as Tokens.Code
        const language = code.lang?.trim().split(/\s+/)[0] || null
        nodes.push({
          type: "codeBlock",
          attrs: { language },
          ...(code.text ? { content: [{ type: "text", text: code.text }] } : {}),
        })
        break
      }
      case "hr":
        nodes.push({ type: "horizontalRule" })
        break
      case "list": {
        const list = token as Tokens.List
        const items = list.items.map(listItem)
        if (items.length === 0) break
        if (list.ordered) {
          const start = Number(list.start)
          nodes.push({
            type: "orderedList",
            ...(Number.isFinite(start) && start !== 1 ? { attrs: { start } } : {}),
            content: items,
          })
        } else {
          nodes.push({ type: "bulletList", content: items })
        }
        break
      }
      case "table": {
        nodes.push(...tableToBlocks(token as Tokens.Table))
        break
      }
      case "html": {
        const plain = stripHtml((token as Tokens.HTML).text)
        if (plain) nodes.push({ type: "paragraph", content: [{ type: "text", text: plain }] })
        break
      }
      default:
        break
    }
  }
  return nodes
}

export function parseMarkdownToTiptap(markdown: string): JSONContent {
  const source = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  const tokens = marked.lexer(source, { gfm: true })
  const content = blockTokens(tokens)
  return {
    type: "doc",
    content: content.length > 0 ? content : [{ type: "paragraph" }],
  }
}

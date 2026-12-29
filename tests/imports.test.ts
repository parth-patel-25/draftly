import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { JSONContent } from "@tiptap/core"

import { BadRequestError } from "@/lib/data/errors"
import { parseImportFile } from "@/lib/imports/parse"
import { parseMarkdownToTiptap } from "@/lib/imports/markdown"
import { parsePlainTextToTiptap } from "@/lib/imports/plain-text"
import { htmlToTiptap } from "@/lib/imports/html"
import { importDocument, sanitizeUploadFileName } from "@/lib/imports/service"
import { validateImportFile, titleFromFileName } from "@/lib/imports/validate-file"
import { buildDocxFixture, docxListItem, docxParagraph } from "./docx-fixture"
import { createTestContext, type TestContext } from "./helpers"

const storage = vi.hoisted(() => ({
  stored: [] as string[],
  deleted: [] as string[][],
  failNextUpload: false,
}))

vi.mock("@/lib/uploads/storage", () => ({
  storeUploadedFile: vi.fn(async ({ fileName }: { fileName: string }) => {
    const storagePath = `data/uploads/test-${fileName}`
    storage.stored.push(storagePath)
    return { storagePath }
  }),
  deleteStoredAttachments: vi.fn(async (paths: string[]) => {
    storage.deleted.push(paths)
  }),
}))

function textOf(node: JSONContent): string {
  if (node.type === "text") return node.text ?? ""
  return (node.content ?? []).map(textOf).join("")
}

describe("file validation and titles", () => {
  it("accepts supported files and rejects unsupported, empty, or oversized ones", () => {
    expect(validateImportFile({ name: "notes.md", size: 120 })).toEqual({ ok: true, extension: ".md" })
    expect(validateImportFile({ name: "PLAN.TXT", size: 12 })).toEqual({ ok: true, extension: ".txt" })
    expect(validateImportFile({ name: "brief.docx", size: 2048 })).toEqual({ ok: true, extension: ".docx" })

    expect(validateImportFile({ name: "photo.png", size: 500 })).toMatchObject({ ok: false })
    expect(validateImportFile({ name: "no-extension", size: 500 })).toMatchObject({ ok: false })
    expect(validateImportFile({ name: "empty.txt", size: 0 })).toMatchObject({ ok: false })
    expect(validateImportFile({ name: "big.txt", size: 3 * 1024 * 1024 }).ok).toBe(false)
  })

  it("derives a readable title and sanitises stored file names", () => {
    expect(titleFromFileName("launch-week_runbook.md")).toBe("launch week runbook")
    expect(titleFromFileName(".txt")).toBe("Untitled document")
    expect(titleFromFileName(`${"a".repeat(300)}.txt`).length).toBeLessThanOrEqual(160)
    expect(sanitizeUploadFileName("../../etc/passwd.txt")).toBe("passwd.txt")
    expect(sanitizeUploadFileName("folder/notes.md")).toBe("notes.md")
  })
})

describe("plain text and markdown parsing", () => {
  it("maps blank lines to paragraphs and single newlines to soft breaks", () => {
    const doc = parsePlainTextToTiptap("\uFEFFFirst line\nsecond line\r\n\r\n\r\nNext paragraph")
    expect(doc.content).toHaveLength(2)
    expect(doc.content?.[0]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "First line" },
        { type: "hardBreak" },
        { type: "text", text: "second line" },
      ],
    })
    expect(textOf(doc.content![1]!)).toBe("Next paragraph")
    expect(parsePlainTextToTiptap("   \n\n  ").content).toEqual([{ type: "paragraph" }])
  })

  it("preserves headings, marks, lists, quotes, code, links, and tables from markdown", () => {
    const markdown = [
      "# Launch notes",
      "",
      "A **bold** and *italic* and ~~old~~ and `code` [link](https://example.com) [bad](javascript:alert(1)).",
      "",
      "- First",
      "- Second",
      "",
      "3. Third",
      "4. Fourth",
      "",
      "> Quoted line",
      "",
      "```ts",
      "const x = 1",
      "```",
      "",
      "---",
      "",
      "| Name | Role |",
      "| --- | --- |",
      "| Parth | Owner |",
    ].join("\n")

    const doc = parseMarkdownToTiptap(markdown)
    const types = (doc.content ?? []).map((node) => node.type)
    expect(types).toEqual([
      "heading",
      "paragraph",
      "bulletList",
      "orderedList",
      "blockquote",
      "codeBlock",
      "horizontalRule",
      "paragraph",
      "paragraph",
    ])
    expect(doc.content![0]).toMatchObject({ attrs: { level: 1 } })
    expect(doc.content![0]?.content?.[0]).toMatchObject({ text: "Launch notes" })

    const paragraph = doc.content![1]!
    const marks = (paragraph.content ?? []).flatMap((node) => (node.marks ?? []).map((mark) => mark.type))
    expect(marks).toEqual(expect.arrayContaining(["bold", "italic", "strike", "code", "link"]))
    // javascript: URLs are stripped while the label text survives.
    const linkMarks = (paragraph.content ?? []).flatMap((node) => node.marks ?? [])
    expect(linkMarks.filter((mark) => mark.type === "link")).toHaveLength(1)
    expect(linkMarks.find((mark) => mark.type === "link")?.attrs?.href).toBe("https://example.com/")

    expect(doc.content![2]?.content).toHaveLength(2)
    expect(doc.content![3]).toMatchObject({ attrs: { start: 3 } })
    expect(doc.content![5]).toMatchObject({ attrs: { language: "ts" } })
    expect(textOf(doc.content![5]!)).toBe("const x = 1")
    expect(textOf(doc.content![7]!)).toContain("Name")
    expect(textOf(doc.content![8]!)).toContain("Parth")
  })

  it("handles nested lists and empty markdown safely", () => {
    const nested = parseMarkdownToTiptap("- Parent\n  - Child\n- Sibling")
    expect(nested.content?.[0]?.type).toBe("bulletList")
    const firstItem = nested.content![0]!.content![0]!
    expect(firstItem.content?.map((node) => node.type)).toEqual(["paragraph", "bulletList"])
    expect(parseMarkdownToTiptap("").content).toEqual([{ type: "paragraph" }])
  })
})

describe("HTML to Tiptap (docx body)", () => {
  it("maps mammoth-style HTML into schema-safe nodes with marks", () => {
    const doc = htmlToTiptap(
      `<h1>Heading</h1><p>Hello <strong>bold</strong>, <em>italic</em>, <u>under</u>, <s>gone</s>, <a href="https://example.com">link</a><br>next line</p><ul><li><p>One</p><ul><li>Nested</li></ul></li><li>Two</li></ul><ol><li>Step</li></ol><blockquote><p>Quote</p></blockquote><pre><code>let a = 1\nlet b = 2</code></pre><hr><p><a href="javascript:alert(1)">unsafe</a></p>`
    )

    const types = (doc.content ?? []).map((node) => node.type)
    expect(types).toEqual([
      "heading",
      "paragraph",
      "bulletList",
      "orderedList",
      "blockquote",
      "codeBlock",
      "horizontalRule",
      "paragraph",
    ])
    const inline = doc.content![1]!
    expect(inline.content?.some((node) => node.type === "hardBreak")).toBe(true)
    const marks = (inline.content ?? []).flatMap((node) => (node.marks ?? []).map((mark) => mark.type))
    expect(marks).toEqual(expect.arrayContaining(["bold", "italic", "underline", "strike", "link"]))
    expect(marks.join(",")).not.toMatch(/javascript/)
    expect(textOf(doc.content![5]!)).toBe("let a = 1\nlet b = 2")
    expect(textOf(doc.content![7]!)).toBe("unsafe")
  })
})

describe("DOCX parsing and import service", () => {
  let ctx: TestContext

  beforeEach(async () => {
    storage.stored.length = 0
    storage.deleted.length = 0
    ctx = await createTestContext()
  })

  afterEach(() => {
    ctx.repository.close()
  })

  it("imports a real .docx end to end and stores the original attachment", async () => {
    const body = [
      docxParagraph("Project brief", "Heading1"),
      `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Bold intro</w:t></w:r><w:r><w:t xml:space="preserve"> and plain</w:t></w:r></w:p>`,
      docxListItem("First bullet"),
      docxListItem("Second bullet"),
      docxListItem("Step one", { ordered: true }),
    ].join("")
    const bytes = await buildDocxFixture(body)

    const document = await importDocument(ctx.parth, ctx.repository, {
      fileName: "project-brief.docx",
      bytes,
    })

    expect(document.title).toBe("project brief")
    expect(document.role).toBe("owner")
    expect((document.content.content ?? []).map((node) => node.type)).toEqual([
      "heading",
      "paragraph",
      "bulletList",
      "orderedList",
    ])
    expect(document.excerpt).toContain("Bold intro and plain")

    const attachmentPaths = await ctx.repository.listAttachmentPaths(document.id)
    expect(attachmentPaths).toEqual(["data/uploads/test-project-brief.docx"])
    expect(storage.stored).toEqual(["data/uploads/test-project-brief.docx"])
  })

  it("imports markdown and rejects unreadable or empty files", async () => {
    const markdown = new TextEncoder().encode("# Plan\n\n- Ship it\n- Tell people")
    const document = await importDocument(ctx.parth, ctx.repository, {
      fileName: "q4_plan.md",
      bytes: markdown,
    })
    expect(document.title).toBe("q4 plan")
    expect(document.content.content?.[0]?.type).toBe("heading")

    await expect(
      parseImportFile("empty.txt", new TextEncoder().encode("   \n\n  "))
    ).rejects.toBeInstanceOf(BadRequestError)
    await expect(
      parseImportFile("script.exe", new TextEncoder().encode("nope"))
    ).rejects.toBeInstanceOf(BadRequestError)
    await expect(
      parseImportFile("broken.docx", new TextEncoder().encode("not a zip"))
    ).rejects.toBeInstanceOf(BadRequestError)
    await expect(
      parseImportFile("binary.txt", new Uint8Array([0xff, 0xfe, 0x00, 0x81]))
    ).rejects.toBeInstanceOf(BadRequestError)
  })

  it("rolls back the document and upload when storing the attachment fails", async () => {
    const spy = vi
      .spyOn(ctx.repository, "insertAttachment")
      .mockRejectedValueOnce(new Error("storage offline"))
    const bytes = new TextEncoder().encode("Notes that should not survive a failed import")

    await expect(
      importDocument(ctx.parth, ctx.repository, { fileName: "notes.txt", bytes })
    ).rejects.toThrow("storage offline")

    spy.mockRestore()
    const documents = await ctx.repository.listAccessibleDocuments(ctx.parth.id)
    expect(documents.some((doc) => doc.title === "notes")).toBe(false)
    expect(storage.deleted).toEqual([["data/uploads/test-notes.txt"]])
  })
})

"use client"

import { useEffect, useRef } from "react"
import type { JSONContent } from "@tiptap/core"
import { Placeholder } from "@tiptap/extensions"
import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import TextAlign from "@tiptap/extension-text-align"
import { EyeIcon } from "lucide-react"

import { PermissionBadge } from "@/components/dashboard/permission-badge"
import { EditorToolbar } from "@/components/editor/editor-toolbar"
import { UserAvatar } from "@/components/layout/user-avatar"
import { EMPTY_DOCUMENT_TITLE, MAX_TITLE_LENGTH } from "@/lib/constants"
import type { ExternalDocumentContent } from "@/hooks/use-document-autosave"
import type { DocumentRole, Profile } from "@/types"

interface DocumentEditorProps {
  initialContent: JSONContent
  /** Newer server content pushed in after an idle remote sync or conflict reload. */
  externalContent: ExternalDocumentContent | null
  title: string
  onTitleChange: (value: string) => void
  onTitleBlur: () => void
  onContentChange: (content: JSONContent) => void
  canEdit: boolean
  role: DocumentRole
  owner: Pick<Profile, "fullName" | "avatarUrl">
}

const EDITOR_ATTRIBUTES = {
  class: "tiptap",
  role: "textbox",
  "aria-multiline": "true",
  "aria-label": "Document content",
  spellcheck: "true",
} as const

function EditorSurface({
  initialContent,
  externalContent,
  canEdit,
  onContentChange,
}: {
  initialContent: JSONContent
  externalContent: ExternalDocumentContent | null
  canEdit: boolean
  onContentChange: (content: JSONContent) => void
}) {
  const appliedRevisionRef = useRef(0)
  const editor = useEditor({
    immediatelyRender: false,
    editable: canEdit,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({
        placeholder: canEdit
          ? "Start writing. The first sentence doesn’t have to be the best one."
          : "This document is empty.",
      }),
    ],
    content: initialContent,
    editorProps: { attributes: EDITOR_ATTRIBUTES },
    onUpdate: ({ editor: instance }) => {
      if (canEdit) onContentChange(instance.getJSON())
    },
  })

  // Pull in server content that arrived after mount (idle remote sync, conflict
  // reload) without emitting an update, so it is not treated as a local edit.
  useEffect(() => {
    if (!editor || !externalContent) return
    if (externalContent.revision === appliedRevisionRef.current) return
    appliedRevisionRef.current = externalContent.revision
    editor.commands.setContent(externalContent.content, { emitUpdate: false })
  }, [editor, externalContent])

  return (
    <>
      {canEdit && (
        <div className="sticky top-14 z-20 -mx-1 bg-background/80 px-1 py-2 backdrop-blur-md">
          {editor ? (
            <EditorToolbar editor={editor} />
          ) : (
            <div
              aria-hidden="true"
              className="h-[3.25rem] rounded-xl border border-border bg-card/90 shadow-lift"
            />
          )}
        </div>
      )}

      <div className="relative min-h-[22rem]">
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          <div className="flex flex-col gap-3 pt-1" aria-hidden="true">
            <div className="h-5 w-full animate-pulse rounded-md bg-muted/70" />
            <div className="h-5 w-11/12 animate-pulse rounded-md bg-muted/60" />
            <div className="h-5 w-3/4 animate-pulse rounded-md bg-muted/50" />
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
        <span className="font-mono text-[0.7rem] tabular-nums">
          {editor ? <WordCount editor={editor} /> : "0 words"}
        </span>
        <span>
          {canEdit ? "Changes save automatically while you write." : "Shared with you as read-only."}
        </span>
      </footer>
    </>
  )
}

function WordCount({ editor }: { editor: NonNullable<ReturnType<typeof useEditor>> }) {
  const count = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const text = current.state.doc.textContent.trim()
      return text ? text.split(/\s+/).length : 0
    },
  })
  return (
    <>
      {count} {count === 1 ? "word" : "words"}
    </>
  )
}

export function DocumentEditor({
  initialContent,
  externalContent,
  title,
  onTitleChange,
  onTitleBlur,
  onContentChange,
  canEdit,
  role,
  owner,
}: DocumentEditorProps) {
  const ownerLabel = role === "owner" ? "You" : owner.fullName

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 pt-7 pb-24 sm:px-8 lg:pt-9">
      <header className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <UserAvatar name={owner.fullName} src={owner.avatarUrl} size="sm" />
            <span>
              {role === "owner" ? "Owned by you" : `Shared by ${ownerLabel}`}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <PermissionBadge role={role} />
        </div>

        {canEdit ? (
          <textarea
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            onBlur={onTitleBlur}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                event.currentTarget.blur()
              }
            }}
            rows={1}
            maxLength={MAX_TITLE_LENGTH}
            placeholder={EMPTY_DOCUMENT_TITLE}
            aria-label="Document title"
            spellCheck={false}
            className="field-sizing-content w-full resize-none overflow-hidden rounded-sm bg-transparent font-display text-[clamp(2.3rem,5.2vw,3.4rem)] leading-[1.06] tracking-[-0.022em] text-foreground outline-none placeholder:text-muted-foreground/45 focus-visible:ring-0"
          />
        ) : (
          <h1 className="font-display text-[clamp(2.3rem,5.2vw,3.4rem)] leading-[1.06] tracking-[-0.022em] text-balance">
            {title || EMPTY_DOCUMENT_TITLE}
          </h1>
        )}
      </header>

      {!canEdit && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <EyeIcon className="mt-0.5 size-4 shrink-0 text-brand" />
          <span>
            You have view-only access to this document. Ask the owner if you need to make changes.
          </span>
        </div>
      )}

      <EditorSurface
        initialContent={initialContent}
        externalContent={externalContent}
        canEdit={canEdit}
        onContentChange={onContentChange}
      />
    </main>
  )
}

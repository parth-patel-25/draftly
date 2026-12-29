"use client"

import type { Editor } from "@tiptap/react"
import { useEditorState } from "@tiptap/react"
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  TextQuoteIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

interface EditorToolbarProps {
  editor: Editor
}

const BLOCK_OPTIONS = [
  { value: "paragraph", label: "Paragraph" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
] as const

type BlockValue = (typeof BLOCK_OPTIONS)[number]["value"]

const ALIGNMENTS = [
  { value: "left", label: "Align left", icon: AlignLeftIcon },
  { value: "center", label: "Align center", icon: AlignCenterIcon },
  { value: "right", label: "Align right", icon: AlignRightIcon },
  { value: "justify", label: "Justify", icon: AlignJustifyIcon },
] as const

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border" />
}

interface ToolButtonProps {
  label: string
  icon: typeof BoldIcon
  active?: boolean
  disabled?: boolean
  onClick: () => void
}

function ToolButton({ label, icon: Icon, active = false, disabled = false, onClick }: ToolButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "size-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground",
        active && "bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand"
      )}
    >
      <Icon />
    </Button>
  )
}

export function EditorToolbar({ editor }: EditorToolbarProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const block: BlockValue = current.isActive("heading", { level: 1 })
        ? "h1"
        : current.isActive("heading", { level: 2 })
          ? "h2"
          : current.isActive("heading", { level: 3 })
            ? "h3"
            : "paragraph"
      const align =
        (current.getAttributes("heading").textAlign as string | undefined) ??
        (current.getAttributes("paragraph").textAlign as string | undefined) ??
        "left"
      return {
        block,
        bold: current.isActive("bold"),
        italic: current.isActive("italic"),
        underline: current.isActive("underline"),
        bulletList: current.isActive("bulletList"),
        orderedList: current.isActive("orderedList"),
        blockquote: current.isActive("blockquote"),
        align: align === "center" || align === "right" || align === "justify" ? align : "left",
        canUndo: current.can().undo(),
        canRedo: current.can().redo(),
      }
    },
  })

  function setBlock(value: BlockValue) {
    if (value === "paragraph") {
      editor.chain().focus().setParagraph().run()
      return
    }
    const level = Number(value.slice(1)) as 1 | 2 | 3
    editor.chain().focus().setHeading({ level }).run()
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="scrollbar-subtle flex items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-card/95 p-1.5 shadow-lift backdrop-blur-sm sm:flex-wrap sm:overflow-visible"
    >
      <ToolButton
        label="Undo (Ctrl+Z)"
        icon={Undo2Icon}
        disabled={!state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      />
      <ToolButton
        label="Redo (Ctrl+Shift+Z)"
        icon={Redo2Icon}
        disabled={!state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      />

      <Divider />

      <Select
        value={state?.block ?? "paragraph"}
        onValueChange={(value) => setBlock(value as BlockValue)}
      >
        <SelectTrigger
          aria-label="Text style"
          className="h-8 w-[7.5rem] shrink-0 rounded-lg border-transparent bg-transparent text-[0.8rem] font-medium shadow-none hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="min-w-[9rem]">
          {BLOCK_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value} className="font-sans">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Divider />

      <ToolButton
        label="Bold (Ctrl+B)"
        icon={BoldIcon}
        active={state.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <ToolButton
        label="Italic (Ctrl+I)"
        icon={ItalicIcon}
        active={state.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <ToolButton
        label="Underline (Ctrl+U)"
        icon={UnderlineIcon}
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      />

      <Divider />

      <ToolButton
        label="Bulleted list"
        icon={ListIcon}
        active={state.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <ToolButton
        label="Numbered list"
        icon={ListOrderedIcon}
        active={state.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      />
      <ToolButton
        label="Quote"
        icon={TextQuoteIcon}
        active={state.blockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />

      <Divider />

      {ALIGNMENTS.map((alignment) => (
        <ToolButton
          key={alignment.value}
          label={alignment.label}
          icon={alignment.icon}
          active={state.align === alignment.value}
          onClick={() => editor.chain().focus().setTextAlign(alignment.value).run()}
        />
      ))}

      <Divider />

      <ToolButton
        label="Clear formatting"
        icon={RemoveFormattingIcon}
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
      />
    </div>
  )
}

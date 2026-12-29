"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DocumentEditor } from "@/components/editor/document-editor"
import { EditorHeader } from "@/components/editor/editor-header"
import { ShareDialog } from "@/components/sharing/share-dialog"
import { useDocumentAutosave } from "@/hooks/use-document-autosave"
import { ROUTES } from "@/lib/routes"
import type { AuthMode, AuthUser, DocumentDetail, Profile } from "@/types"

interface DocumentWorkspaceProps {
  document: DocumentDetail
  user: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
}

export function DocumentWorkspace({
  document,
  user,
  authMode,
  demoAccounts,
}: DocumentWorkspaceProps) {
  const router = useRouter()
  const canEdit = document.role === "owner" || document.role === "editor"
  const canShare = document.role === "owner"
  const [shareOpen, setShareOpen] = useState(false)

  const autosave = useDocumentAutosave({
    documentId: document.id,
    initialTitle: document.title,
    initialContent: document.content,
    initialUpdatedAt: document.updatedAt,
    canEdit,
  })

  async function handleBack() {
    const saved = await autosave.flush()
    if (!saved) {
      toast.error(
        "We couldn’t save your latest changes. Retry the save before leaving so nothing is lost."
      )
      return
    }
    router.push(ROUTES.dashboard)
  }

  return (
    <div className="paper-wash relative min-h-dvh bg-background">
      <EditorHeader
        user={user}
        authMode={authMode}
        demoAccounts={demoAccounts}
        canEdit={canEdit}
        canShare={canShare}
        saveStatus={autosave.status}
        lastSavedAt={autosave.lastSavedAt}
        errorMessage={autosave.errorMessage}
        onRetry={autosave.retry}
        onBack={() => void handleBack()}
        onShare={() => setShareOpen(true)}
      />

      <DocumentEditor
        initialContent={document.content}
        title={autosave.title}
        onTitleChange={autosave.onTitleChange}
        onTitleBlur={autosave.finalizeTitle}
        onContentChange={autosave.markContentDirty}
        canEdit={canEdit}
        role={document.role}
        owner={document.owner}
      />

      {shareOpen && (
        <ShareDialog
          documentId={document.id}
          documentTitle={autosave.title.trim() || document.title}
          owner={user}
          authMode={authMode}
          demoAccounts={demoAccounts}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ConflictBanner } from "@/components/editor/conflict-banner"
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
    initialVersion: document.version,
    canEdit,
    onRemoteApplied: () => {
      toast.info("Updated with the latest changes from another collaborator.")
    },
  })

  async function handleBack() {
    if (autosave.conflict) {
      toast.error("Resolve the version conflict before leaving so no edits are lost.")
      return
    }
    const saved = await autosave.flush()
    if (!saved) {
      toast.error(
        "We couldn’t save your latest changes. Retry the save before leaving so nothing is lost."
      )
      return
    }
    router.push(ROUTES.dashboard)
  }

  function handleReloadLatest() {
    void autosave.reloadLatest().then((resolved) => {
      if (resolved) toast.info("Loaded the latest version of this document.")
    })
  }

  function handleKeepMyVersion() {
    void autosave.keepMyVersion().then((resolved) => {
      if (resolved) toast.success("Your version was saved.")
    })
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
        externalContent={autosave.externalContent}
        title={autosave.title}
        onTitleChange={autosave.onTitleChange}
        onTitleBlur={autosave.finalizeTitle}
        onContentChange={autosave.markContentDirty}
        canEdit={canEdit}
        role={document.role}
        owner={document.owner}
      />

      {autosave.conflict && (
        <ConflictBanner
          conflict={autosave.conflict}
          resolving={autosave.resolving}
          error={autosave.conflictError}
          onReloadLatest={handleReloadLatest}
          onKeepMyVersion={handleKeepMyVersion}
        />
      )}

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

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { DashboardMain } from "@/components/dashboard/dashboard-main"
import { DeleteDocumentDialog } from "@/components/dashboard/delete-document-dialog"
import { RenameDocumentDialog } from "@/components/dashboard/rename-document-dialog"
import { UploadDialog } from "@/components/imports/upload-dialog"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { documentsQueryKey, useDocuments } from "@/hooks/use-documents"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import { ROUTES, type DashboardView } from "@/lib/routes"
import type { AuthMode, AuthUser, DocumentDetail, DocumentSummary, Profile } from "@/types"

interface DashboardWorkspaceProps {
  user: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
  view: DashboardView
}

export function DashboardWorkspace({
  user,
  authMode,
  demoAccounts,
  view,
}: DashboardWorkspaceProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const documentsQuery = useDocuments()

  const [query, setQuery] = useState("")
  const [uploadOpen, setUploadOpen] = useState(false)
  const [renaming, setRenaming] = useState<DocumentSummary | null>(null)
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null)

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest<DocumentDetail>(API_ROUTES.documents.base, { method: "POST", body: {} }),
    onSuccess: (document) => {
      queryClient.setQueryData<DocumentSummary[]>(documentsQueryKey, (current) =>
        current ? [document, ...current] : current
      )
      router.push(ROUTES.document(document.id))
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiClientError ? error.message : "Could not create a new document"
      )
    },
  })

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:flex-row">
      <AppSidebar
        user={user}
        authMode={authMode}
        demoAccounts={demoAccounts}
        activeView={view}
        documents={documentsQuery.data}
        onNewDocument={() => createMutation.mutate()}
        onOpenUpload={() => setUploadOpen(true)}
        isCreating={createMutation.isPending}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardMain
          user={user}
          view={view}
          documents={documentsQuery.data}
          isLoading={documentsQuery.isLoading}
          isError={documentsQuery.isError}
          onRetry={() => void documentsQuery.refetch()}
          query={query}
          onQueryChange={setQuery}
          onNewDocument={() => createMutation.mutate()}
          onOpenUpload={() => setUploadOpen(true)}
          onRename={setRenaming}
          onDelete={setDeleting}
          isCreating={createMutation.isPending}
        />
      </div>

      {uploadOpen && <UploadDialog onClose={() => setUploadOpen(false)} />}

      {renaming && (
        <RenameDocumentDialog document={renaming} onClose={() => setRenaming(null)} />
      )}
      {deleting && (
        <DeleteDocumentDialog document={deleting} onClose={() => setDeleting(null)} />
      )}
    </div>
  )
}

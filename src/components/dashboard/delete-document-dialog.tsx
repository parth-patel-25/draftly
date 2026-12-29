"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2Icon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { documentsQueryKey } from "@/hooks/use-documents"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import type { DocumentSummary } from "@/types"

interface DeleteDocumentDialogProps {
  document: DocumentSummary
  onClose: () => void
}

export function DeleteDocumentDialog({ document, onClose }: DeleteDocumentDialogProps) {
  const queryClient = useQueryClient()
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    if (isDeleting) return
    setIsDeleting(true)
    setError(null)
    try {
      await apiRequest(API_ROUTES.documents.byId(document.id), { method: "DELETE" })
      await queryClient.invalidateQueries({ queryKey: documentsQueryKey })
      toast.success(`Deleted “${document.title}”`)
      onClose()
    } catch (caught) {
      const message =
        caught instanceof ApiClientError ? caught.message : "Could not delete the document"
      setError(message)
      toast.error(message)
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isDeleting && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl tracking-[-0.01em]">
            Delete “{document.title}”?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the document for you and everyone it was shared with. This
            action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Keep document</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => void handleDelete()}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <Trash2Icon data-icon="inline-start" />
            )}
            {isDeleting ? "Deleting…" : "Delete permanently"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

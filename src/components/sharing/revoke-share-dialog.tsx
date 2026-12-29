"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2Icon, UserMinusIcon } from "lucide-react"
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
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import type { DocumentShare } from "@/types"

interface RevokeShareDialogProps {
  documentId: string
  share: DocumentShare
  onClose: () => void
}

export function RevokeShareDialog({ documentId, share, onClose }: RevokeShareDialogProps) {
  const queryClient = useQueryClient()
  const [isRevoking, setIsRevoking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleRevoke() {
    if (isRevoking) return
    setIsRevoking(true)
    setError(null)
    try {
      await apiRequest(API_ROUTES.documents.shareById(documentId, share.id), { method: "DELETE" })
      await queryClient.invalidateQueries({ queryKey: ["shares", documentId] })
      toast.success(`Revoked access for ${share.fullName}`)
      onClose()
    } catch (caught) {
      const message =
        caught instanceof ApiClientError ? caught.message : "Could not revoke access"
      setError(message)
      toast.error(message)
      setIsRevoking(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isRevoking && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl tracking-[-0.01em]">
            Revoke access for {share.fullName}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {share.email} will immediately lose access to this document. You can invite them again
            later.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRevoking}>Keep access</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => void handleRevoke()}
            disabled={isRevoking}
          >
            {isRevoking ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <UserMinusIcon data-icon="inline-start" />
            )}
            {isRevoking ? "Revoking…" : "Revoke access"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2Icon } from "lucide-react"
import { useForm, type FieldErrors } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import { documentsQueryKey } from "@/hooks/use-documents"
import { renameDocumentSchema, type RenameDocumentInput } from "@/lib/validations"
import type { DocumentSummary } from "@/types"

interface RenameDocumentDialogProps {
  document: DocumentSummary
  onClose: () => void
}

export function RenameDocumentDialog({ document, onClose }: RenameDocumentDialogProps) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<RenameDocumentInput>({
    resolver: zodResolver(renameDocumentSchema),
    defaultValues: { title: document.title },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: RenameDocumentInput) {
    setFormError(null)
    try {
      await apiRequest(API_ROUTES.documents.byId(document.id), {
        method: "PATCH",
        body: { title: values.title },
      })
      await queryClient.invalidateQueries({ queryKey: documentsQueryKey })
      toast.success("Document renamed")
      onClose()
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : "Could not rename the document"
      setFormError(message)
      toast.error(message)
    }
  }

  function onInvalid(fieldErrors: FieldErrors<RenameDocumentInput>) {
    const first = Object.values(fieldErrors)[0]
    toast.error(first?.message ?? "Please check the highlighted fields")
  }

  function handleOpenChange(open: boolean) {
    if (!open && !isSubmitting) onClose()
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-0.01em]">Rename document</DialogTitle>
          <DialogDescription>
            Give this page a title you will recognise later. Links and sharing stay the same.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} noValidate className="flex flex-col gap-5">
          <FieldGroup>
            <Field data-invalid={Boolean(errors.title)}>
              <FieldLabel htmlFor="rename-title">Title</FieldLabel>
              <Input
                id="rename-title"
                autoFocus
                autoComplete="off"
                maxLength={200}
                aria-invalid={Boolean(errors.title)}
                {...form.register("title")}
              />
              <FieldError errors={[errors.title]} />
            </Field>
          </FieldGroup>

          {formError && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
              {isSubmitting ? "Saving…" : "Save title"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

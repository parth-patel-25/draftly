"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2Icon, ShieldCheckIcon, UserPlusIcon } from "lucide-react"
import { Controller, useForm, type FieldErrors } from "react-hook-form"
import { toast } from "sonner"

import { CollaboratorList } from "@/components/sharing/collaborator-list"
import { RevokeShareDialog } from "@/components/sharing/revoke-share-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ApiClientError, apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import { shareDocumentSchema, type ShareDocumentInput } from "@/lib/validations"
import type { AuthMode, AuthUser, DocumentShare, Profile } from "@/types"

interface ShareDialogProps {
  documentId: string
  documentTitle: string
  owner: AuthUser
  authMode: AuthMode
  demoAccounts: Profile[]
  onClose: () => void
}

const sharesQueryKey = (documentId: string) => ["shares", documentId] as const

export function ShareDialog({
  documentId,
  documentTitle,
  owner,
  authMode,
  demoAccounts,
  onClose,
}: ShareDialogProps) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<DocumentShare | null>(null)

  const sharesQuery = useQuery({
    queryKey: sharesQueryKey(documentId),
    queryFn: ({ signal }) =>
      apiRequest<DocumentShare[]>(API_ROUTES.documents.shares(documentId), { signal }),
  })

  const form = useForm<ShareDocumentInput>({
    resolver: zodResolver(shareDocumentSchema),
    defaultValues: { email: "", permission: "viewer" },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: ShareDocumentInput) {
    setFormError(null)
    try {
      const share = await apiRequest<DocumentShare>(API_ROUTES.documents.shares(documentId), {
        method: "POST",
        body: values,
      })
      await queryClient.invalidateQueries({ queryKey: sharesQueryKey(documentId) })
      form.reset({ email: "", permission: values.permission })
      toast.success(`Shared with ${share.fullName}`)
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : "Could not share the document"
      setFormError(message)
      toast.error(message)
    }
  }

  function onInvalid(fieldErrors: FieldErrors<ShareDocumentInput>) {
    const first = Object.values(fieldErrors)[0]
    toast.error(first?.message ?? "Please check the highlighted fields")
  }

  function handleOpenChange(open: boolean) {
    if (!open && !isSubmitting && !revoking) onClose()
  }

  const shares = sharesQuery.data
  const quickAddAccounts =
    authMode === "demo" && shares
      ? demoAccounts.filter(
          (account) =>
            account.id !== owner.id && !shares.some((share) => share.userId === account.id)
        )
      : []
  const peopleCount = (shares?.length ?? 0) + 1

  return (
    <>
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="gap-5 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl tracking-[-0.01em]">
              Share “{documentTitle}”
            </DialogTitle>
            <DialogDescription>
              Invite teammates by email and choose whether they can view or edit. Only you, the
              owner, can manage access.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit(onSubmit, onInvalid)}
            noValidate
            className="flex flex-col gap-2.5"
          >
            <Field data-invalid={Boolean(errors.email)}>
              <FieldLabel htmlFor="share-email">Invite by email</FieldLabel>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="share-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="teammate@company.com"
                  aria-invalid={Boolean(errors.email)}
                  className="h-10 flex-1"
                  {...form.register("email")}
                />
                <div className="flex gap-2">
                  <Controller
                    control={form.control}
                    name="permission"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          id="share-permission"
                          aria-label="Permission"
                          className="h-10 w-[8.75rem] shrink-0"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">Can view</SelectItem>
                          <SelectItem value="editor">Can edit</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Button type="submit" disabled={isSubmitting} className="h-10 flex-1 px-4">
                    {isSubmitting ? (
                      <Loader2Icon data-icon="inline-start" className="animate-spin" />
                    ) : (
                      <UserPlusIcon data-icon="inline-start" />
                    )}
                    {isSubmitting ? "Inviting…" : "Invite"}
                  </Button>
                </div>
              </div>
              <FieldError errors={[errors.email]} />
            </Field>

            {quickAddAccounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>Demo accounts:</span>
                {quickAddAccounts.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() =>
                      form.setValue("email", account.email, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-[0.7rem] font-medium text-foreground transition-colors hover:border-brand hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    {account.email}
                  </button>
                ))}
              </div>
            )}

            {formError && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            )}
          </form>

          <section aria-labelledby="access-heading" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="access-heading" className="text-sm font-medium text-foreground">
                People with access
              </h3>
              {!sharesQuery.isLoading && (
                <span className="font-mono text-[0.7rem] text-muted-foreground">
                  {peopleCount} {peopleCount === 1 ? "person" : "people"}
                </span>
              )}
            </div>

            <CollaboratorList
              owner={owner}
              shares={shares}
              isLoading={sharesQuery.isLoading}
              isError={sharesQuery.isError}
              onRetry={() => void sharesQuery.refetch()}
              onRevoke={setRevoking}
            />
          </section>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
            Access is enforced on the server for every read, edit, and share change — viewers can
            never write, and only the owner can invite or revoke.
          </p>
        </DialogContent>
      </Dialog>

      {revoking && (
        <RevokeShareDialog
          documentId={documentId}
          share={revoking}
          onClose={() => setRevoking(null)}
        />
      )}
    </>
  )
}

import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DocumentWorkspace } from "@/components/editor/document-workspace"
import { getCurrentUser, requireUser } from "@/lib/auth/session"
import { getRepository } from "@/lib/data"
import { NotFoundError } from "@/lib/data/errors"
import { getDocument } from "@/lib/documents/service"
import { getAuthMode } from "@/lib/supabase/config"

interface DocumentPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: DocumentPageProps): Promise<Metadata> {
  const { id } = await params
  try {
    const user = await getCurrentUser()
    if (!user) return { title: "Document" }
    const document = await getDocument(user, id, await getRepository())
    return {
      title: document.title,
      description: `Read and edit ${document.title} in Draftly.`,
    }
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    return { title: "Document" }
  }
}

export default async function DocumentPage({ params }: DocumentPageProps) {
  const { id } = await params
  const user = await requireUser()
  const repository = await getRepository()

  let document
  try {
    document = await getDocument(user, id, repository)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    throw error
  }

  const authMode = getAuthMode()
  const demoAccounts = authMode === "demo" ? await repository.listProfiles() : []

  return (
    <DocumentWorkspace
      key={document.id}
      document={document}
      user={user}
      authMode={authMode}
      demoAccounts={demoAccounts}
    />
  )
}

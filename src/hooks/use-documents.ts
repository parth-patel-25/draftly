"use client"

import { useQuery } from "@tanstack/react-query"

import { apiRequest } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import type { DocumentSummary } from "@/types"

export const documentsQueryKey = ["documents"] as const

export async function fetchDocuments(signal?: AbortSignal): Promise<DocumentSummary[]> {
  return apiRequest<DocumentSummary[]>(API_ROUTES.documents.base, { signal })
}

export function useDocuments() {
  return useQuery({
    queryKey: documentsQueryKey,
    queryFn: ({ signal }) => fetchDocuments(signal),
  })
}

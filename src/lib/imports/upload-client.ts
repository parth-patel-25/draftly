import { ApiClientError } from "@/lib/api/client"
import { API_ROUTES } from "@/lib/api/routes"
import type { DocumentDetail } from "@/types"

export interface UploadHandle {
  promise: Promise<DocumentDetail>
  abort: () => void
}

/**
 * XMLHttpRequest is used instead of fetch so the dialog can show real upload
 * progress (fetch has no upload progress events in browsers).
 */
export function uploadImportFile(
  file: File,
  options: { onProgress?: (percent: number) => void } = {}
): UploadHandle {
  const xhr = new XMLHttpRequest()
  let finished = false

  const promise = new Promise<DocumentDetail>((resolve, reject) => {
    xhr.open("POST", API_ROUTES.uploads)
    xhr.responseType = "text"

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        options.onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)))
      }
    }
    xhr.onerror = () => {
      finished = true
      reject(
        new ApiClientError(
          "We couldn’t reach Draftly. Check your connection and try again.",
          0,
          "NETWORK_ERROR"
        )
      )
    }
    xhr.onabort = () => {
      finished = true
      reject(new DOMException("Upload cancelled", "AbortError"))
    }
    xhr.onload = () => {
      finished = true
      let payload: unknown = null
      try {
        payload = JSON.parse(xhr.responseText)
      } catch {
        payload = null
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        const data = (payload as { data?: DocumentDetail } | null)?.data
        if (data) {
          options.onProgress?.(100)
          resolve(data)
          return
        }
      }

      const error = (payload as { error?: { message?: string; code?: string } } | null)?.error
      reject(
        new ApiClientError(
          error?.message ?? "We couldn’t import that file. Please try again.",
          xhr.status,
          error?.code ?? "UPLOAD_FAILED"
        )
      )
    }

    const form = new FormData()
    form.append("file", file)
    xhr.send(form)
  })

  return {
    promise,
    abort: () => {
      if (!finished) xhr.abort()
    },
  }
}

import { EMPTY_DOCUMENT_TITLE, MAX_TITLE_LENGTH, UPLOAD_LIMITS } from "@/lib/constants"

export const IMPORT_EXTENSIONS = UPLOAD_LIMITS.acceptedExtensions
export type ImportExtension = (typeof IMPORT_EXTENSIONS)[number]

const ACCEPTED_LIST = IMPORT_EXTENSIONS.join(", ")

const CONTENT_TYPES: Record<ImportExtension, string> = {
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".")
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : ""
}

export function isImportExtension(value: string): value is ImportExtension {
  return (IMPORT_EXTENSIONS as readonly string[]).includes(value)
}

export function getImportContentType(extension: ImportExtension): string {
  return CONTENT_TYPES[extension]
}

export type FileValidationResult =
  | { ok: true; extension: ImportExtension }
  | { ok: false; message: string }

/**
 * Shared by the browser drop zone (fast feedback) and the upload route
 * (authoritative enforcement). Never trust the client-side call alone.
 */
export function validateImportFile(file: { name: string; size: number }): FileValidationResult {
  const name = file.name.trim()
  if (!name) return { ok: false, message: "Choose a file to import" }

  const extension = getFileExtension(name)
  if (!isImportExtension(extension)) {
    return { ok: false, message: `Draftly can only import ${ACCEPTED_LIST} files` }
  }
  if (file.size <= 0) {
    return { ok: false, message: "That file is empty. Add some writing to it first." }
  }
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return {
      ok: false,
      message: `Files must be ${UPLOAD_LIMITS.maxLabel} or smaller`,
    }
  }
  return { ok: true, extension }
}

export function titleFromFileName(fileName: string): string {
  const extension = getFileExtension(fileName)
  const base = (extension ? fileName.slice(0, -extension.length) : fileName)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (!base) return EMPTY_DOCUMENT_TITLE
  return base.slice(0, MAX_TITLE_LENGTH)
}

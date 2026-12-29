export const APP_NAME = "Draftly"
export const APP_TAGLINE = "Your workspace for ideas and documents."

export const AUTOSAVE_DELAY_MS = 900
/** How often an open editor checks for newer server versions written by others. */
export const LIVE_SYNC_INTERVAL_MS = 5_000
export const MAX_TITLE_LENGTH = 160
export const MAX_CONTENT_BYTES = 1_500_000
export const EMPTY_DOCUMENT_TITLE = "Untitled document"

export const UPLOAD_LIMITS = {
  maxBytes: 2 * 1024 * 1024,
  maxLabel: "2 MB",
  acceptedExtensions: [".txt", ".md", ".docx"] as const,
  acceptAttribute:
    ".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  description: "TXT, Markdown, or DOCX — up to 2 MB",
} as const

export const DEMO_SESSION_COOKIE = "draftly_demo_session"
export const DEMO_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7

export const DEMO_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "parth@draftly.demo",
    fullName: "Parth Patel",
    avatarUrl: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "alex@draftly.demo",
    fullName: "Alex Rivera",
    avatarUrl: null,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    email: "maya@draftly.demo",
    fullName: "Maya Chen",
    avatarUrl: null,
  },
] as const

export const PERMISSION_LABELS = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "Can view",
} as const

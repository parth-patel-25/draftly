# Features

Implementation reference for every Draftly feature. For the "why" behind these decisions, see [ARCHITECTURE.md](../ARCHITECTURE.md).

## Authentication

**Location:** `src/app/(auth)/login/`, `src/components/auth/`, `src/lib/auth/`, `src/app/api/auth/`

- **Demo mode:** passwordless account switcher over the three seeded profiles. `POST /api/auth/demo` sets a signed, HTTP-only cookie (`draftly_demo_session`, 7-day TTL). `POST /api/auth/logout` clears it.
- **Supabase mode:** email/password form posts to `POST /api/auth/login`; sessions are managed by `@supabase/ssr`.
- `requireUser()` in Server Components redirects to `/login`; `requireApiUser()` returns `401` for API routes.
- Already-signed-in visitors on `/login` are redirected to `/dashboard`.

**Status:** Demo mode complete and browser-verified; Supabase mode verified against a hosted Supabase project (migrations, seed script, email/password sign-in, and RLS-backed reads/writes).

## Dashboard / library

**Location:** `src/app/(dashboard)/dashboard/`, `src/components/dashboard/`, `src/components/layout/`, `src/hooks/use-documents.ts`

- Server page resolves the user, active view (`all`, `shared`, `recent`), auth mode, and demo profiles.
- `DashboardWorkspace` owns React Query data, create mutation, and which dialog is open (upload, rename, delete).
- `DashboardMain` handles search (`/` shortcut), greeting, spotlight for the latest document, counts, footer, loading skeleton, error retry, and empty states.
- Row actions: open, Rename, Delete (owner only). Shared-with-me rows show their owner and role badge.
- Responsive shell: sidebar at `lg+`, top bar + slide-in navigation sheet below `lg`.

**Status:** Complete and browser-verified.

## Rich-text editor

**Location:** `src/app/(dashboard)/documents/[id]/page.tsx`, `src/components/editor/`

- Tiptap 3 with `StarterKit` (headings 1–3, lists, blockquote, code, links, bold/italic/strike) plus `TextAlign` and `Placeholder`.
- Formatting toolbar: undo, redo, text style select (Paragraph/H1/H2/H3), bold, italic, underline, bulleted list, numbered list, quote, align left/center/right/justify, clear formatting. Buttons expose `aria-pressed` and keep editor focus on mouse down.
- Inline title `<textarea>` with Enter-to-commit, 160-character limit, and fallback to `Untitled document`.
- Word count, ownership/permission metadata, and read-only notice + static title for viewers.
- Unknown or inaccessible IDs call `notFound()` and return HTTP 404.

**Status:** Complete and browser-verified.

## Autosave and concurrent editing

**Location:** `src/hooks/use-document-autosave.ts`, `src/components/editor/save-status.tsx`, `src/components/editor/conflict-banner.tsx`, `src/components/editor/document-workspace.tsx`

See [hooks.md](hooks.md#usedocumentautosave) for the full state machine.

- 900 ms debounce; status states `saved`, `unsaved`, `saving`, `error` (with retry), and `conflict` ("Needs review").
- Every save sends the document `baseVersion`. The server applies the write only when the stored `version` still matches (atomic conditional update + Postgres trigger); otherwise it returns `409 VERSION_CONFLICT` with the current version and timestamp instead of overwriting.
- On conflict, local edits are kept in memory and autosave pauses; a persistent `ConflictBanner` offers **Reload latest** (discard local draft, load the newer version) or **Keep my version** (rebase and explicitly overwrite). Leaving the page is blocked until resolved.
- While an editor is open, a 5-second poll plus focus/tab-visible checks notice newer server versions: when idle the newer version is applied automatically with a toast ("Updated with the latest changes from another collaborator"), and when local edits are pending the conflict banner is raised.
- Edits made while a request is in flight remain pending and trigger a follow-up save.
- Back navigation flushes first and blocks leaving if the save fails or a conflict is unresolved; tab close shows a browser warning; `pagehide`/`visibilitychange` use keepalive for payloads under 60k characters.
- Viewers never schedule or send saves.

**Status:** Complete; covered by `tests/autosave.test.tsx`, `tests/concurrency.test.ts`, and HTTP-level conflict checks.

## Sharing and permissions

**Location:** `src/components/sharing/`, `src/lib/sharing/service.ts`, `src/app/api/documents/[id]/shares/`

- Owner-only share dialog: invite by email as Can view or Can edit, inline Zod validation with error toast, duplicate invite message, demo quick-add chips, collaborator list with loading/error/retry states, revoke confirmation.
- Server rules: owner manages shares; editors and viewers get `403`; outsiders get `404` for document reads; self-invite `400`; duplicate `409`; unknown email `404`; share must belong to the document being revoked.
- Supabase RLS mirrors these rules, with an immutable-owner trigger.

**Status:** Complete; covered by `tests/sharing-and-permissions.test.ts` and browser smoke checks.

## File import

**Location:** `src/components/imports/`, `src/lib/imports/`, `src/app/api/uploads/route.ts`, `src/lib/uploads/storage.ts`

- Supported types: `.txt`, `.md`, `.docx` up to 2 MB.
- Drag/drop or file picker; client-side validation for fast feedback; XHR upload progress, cancel, retry on error; navigates to the new document on success.
- Server pipeline: re-validate → parse to Tiptap JSON → reject empty/unreadable → validate content envelope/size → create document → store original file in local `data/uploads/` or Supabase Storage → insert attachment row. Failures roll back the document and stored object.
- Markdown converter supports headings, paragraphs, marks, lists, blockquotes, code blocks, links (http/https/mailto/# only), and horizontal rules. DOCX conversion skips embedded images by design.

**Status:** Complete; covered by `tests/imports.test.ts` (including a real OOXML fixture) and browser smoke checks.

## Theme and design system

**Location:** `src/app/globals.css`, `src/components/layout/theme-toggle.tsx`, `src/components/providers.tsx`

- Centralized OKLCH CSS variables for warm paper, ink, brand terracotta, sidebar, borders, and destructive states in light and dark themes.
- `next-themes` toggles the `.dark` class; Sonner toasts and shadcn/ui primitives read the same tokens.
- Instrument Serif for display headings and Geist for UI/body, loaded locally via `@fontsource` / `geist`.
- `.paper-wash` decorative background and `.scrollbar-subtle` utility for editor/dialog polish.

**Status:** Complete; light/dark and mobile screenshots in `docs/screenshots/`.

## Error and loading states

- `src/app/not-found.tsx` — branded 404 with a route back to the library.
- `src/app/error.tsx` — client error boundary with retry.
- `src/app/(dashboard)/dashboard/loading.tsx` — dashboard skeleton while the route resolves.
- Document page deliberately has no route-level `loading.tsx` so missing documents return a real 404 before streaming starts.

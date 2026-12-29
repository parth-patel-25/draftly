# Draftly Architecture

This document explains how Draftly is put together, where authorization and validation live, and which trade-offs were made for a 4–6 hour assessment build.

## 1. Goals and constraints

Draftly had to feel like a finished product while still being a real full-stack application:

- Real server-side persistence, not `localStorage`.
- Server-enforced authorization for documents and sharing.
- A polished editor with dependable autosave and file import.
- Supabase Postgres/Auth/Storage as the intended production backend, with SQL migrations and RLS.
- No Supabase credentials were available while the first implementation was built, so the app could not depend on a live cloud project to be reviewable; the Supabase production path was subsequently verified against a hosted Supabase project (migrations, Storage, Auth, seed script, and RLS-backed reads/writes).

The result is **one application with two persistence adapters**:

| Mode | When it is active | Persistence | Auth |
| --- | --- | --- | --- |
| **Demo** | Default when Supabase env vars are absent, or when `DRAFTLY_DEMO_MODE=true` | Local SQLite via Node's built-in `node:sqlite` at `data/draftly.db` + `data/uploads/` | Signed HTTP-only cookie over three seeded accounts |
| **Supabase** | When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are present and demo mode is not forced | Supabase Postgres with RLS + private Storage bucket | Supabase Auth (`@supabase/ssr`) email/password |

`getAuthMode()` in `src/lib/supabase/config.ts` is the single switch. Demo mode is a first-class path used for review and tests; Supabase mode is the deployment path.

## 2. System topology

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Browser                                                                  │
│  Server Components render shells ──► Client Components (editor, dialogs) │
│  React Query cache ◄── apiRequest() ──► /api/* route handlers            │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ same-origin fetch, HttpOnly session cookie
┌───────────────────────────────▼──────────────────────────────────────────┐
│ Next.js App Router (Node runtime)                                        │
│                                                                          │
│  Pages (RSC)                        Route Handlers                       │
│  ├── /login                         ├── /api/auth/{demo,login,logout}     │
│  ├── /dashboard                     ├── /api/documents[/:id]              │
│  └── /documents/[id]                ├── /api/documents/:id/shares[/:sid]  │
│                                     └── /api/uploads                     │
│         │                                     │                          │
│         │ requireUser() / getDocument()       │ requireApiUser()        │
│         │                                     │ parseBody(Zod)           │
│         ▼                                     ▼                          │
│  Domain services: documents, sharing, imports (authorization decisions)  │
│         │                                                                │
│         ▼                                                                │
│  DraftlyRepository interface                                             │
│   ├── LocalRepository ──► node:sqlite (file or :memory: for tests)        │
│   └── SupabaseRepository ──► supabase-js with the signed-in user's client│
└──────────────────────────────────────────────────────────────────────────┘
```

### Why this layering

- **Route handlers stay thin.** They authenticate, validate with Zod, call a service, and return the envelope. Business rules live in services so every transport gets the same decisions.
- **Services own authorization.** `documents/service.ts`, `sharing/service.ts`, and `imports/service.ts` fetch the document for the actor, determine the actor's role, and throw typed `AppError`s. Repositories are deliberately "dumb" persistence APIs.
- **Repositories own query shape.** The SQLite adapter and Supabase adapter return the same domain types (`src/types/index.ts`) and share the same interface (`src/lib/data/repository.ts`), so UI and services never branch on the backend.
- **RLS is a second boundary for Supabase.** Even if a service check were missed, Postgres policies restrict rows to owners, invited collaborators, and owners managing shares. SQLite demo mode has no RLS, so service checks are the authoritative boundary there.
- **Server Components load the initial page.** `/dashboard` resolves the signed-in user and demo profiles; `/documents/[id]` calls `getDocument` and returns a real 404 when the document is missing or inaccessible. Interactive updates then run through React Query and route handlers.

## 3. Data model

```
profiles (id, email unique, full_name, avatar_url, created_at)
    │ 1
    │ owns
    ▼ N
documents (id, title 1..160, content jsonb/TEXT, owner_id, created_at, updated_at, version)
    │ 1                         │ 1
    │ shared via                │ original uploads
    ▼ N                         ▼ N
document_shares             attachments
(id, document_id,           (id, document_id,
 shared_with_user_id,        uploaded_by, file_name,
 permission,                 file_type, file_size,
 created_at)                 storage_path, created_at)
UNIQUE(document_id, shared_with_user_id)
```

- **Content format:** Tiptap/ProseMirror JSON (`{ type: "doc", content: [...] }`). The server validates the envelope (`type: "doc"`) and bounds serialized UTF-8 size at 1.5 MB (`MAX_CONTENT_BYTES`), while keeping node attributes extensible.
- **Roles are not stored on documents.** A user's role is derived: `owner` if `owner_id` matches, otherwise the `permission` from their share row (`editor` or `viewer`). Non-collaborators get no row and a 404 from document reads to avoid leaking existence.
- **Optimistic concurrency (`version`).** Every document has a monotonic `version` starting at `1`. Each successful update increments it inside the same atomic statement — the SQLite adapter uses `UPDATE … WHERE id = ? AND version = ? RETURNING version`, and Postgres uses an `UPDATE … WHERE id = ? AND version = ? RETURNING …` plus a `documents_bump_version` trigger (migration `202612290003_document_versions.sql`) so clients can never set the column directly. A write whose `baseVersion` no longer matches updates zero rows and the service raises `VersionConflictError` (409) carrying the current version and timestamp. Writes without `baseVersion` remain unconditional for scripts.
- **SQLite schema** (`src/lib/data/local/db.ts`) mirrors the Postgres tables with foreign keys, cascades, indexes, and a uniqueness constraint on shares. The database is seeded once when `profiles` is empty.
- **Postgres schema** (`supabase/migrations/202612290001_init.sql`) adds:
  - `updated_at` trigger on document updates.
  - An immutable-ownership trigger so editors can update title/content but cannot rewrite `owner_id`.
  - `handle_new_user` trigger to create a profile from `auth.users`.
  - `SECURITY DEFINER` helpers `is_document_owner`, `can_view_document`, `can_edit_document` to keep RLS non-recursive.
  - RLS policies on all four tables; `202612290002_storage.sql` creates the private `draftly-uploads` bucket with per-user-folder policies and a 2 MB / MIME allowlist.
  - `202612290003_document_versions.sql` adds `version` with a positive check and the `bump_document_version` trigger (idempotent, so existing databases can apply it on its own and fresh ones get it after `001_init.sql`).
- **Indexes:** `documents(owner_id, updated_at desc)` and `documents(updated_at desc)` for library queries; `document_shares(shared_with_user_id, document_id)` and `document_shares(document_id)` for access checks; `attachments(document_id)` for cleanup.

## 4. Authorization matrix

Enforced in services for both adapters, and in RLS policies for Supabase:

| Action | Owner | Editor | Viewer | Signed-in outsider |
| --- | --- | --- | --- | --- |
| See document in library | ✅ | ✅ | ✅ | ❌ |
| Read document (`GET` / page) | ✅ | ✅ | ✅ | ❌ 404 |
| Create document | ✅ (owns it) | ✅ (owns their own) | ✅ (owns their own) | — |
| Update title/content (`PATCH`) | ✅ | ✅ | ❌ 403 | ❌ 404 |
| Delete document | ✅ | ❌ 403 | ❌ 403 | ❌ 404 |
| List shares / invite / revoke | ✅ | ❌ 403 | ❌ 403 | ❌ 404 |
| Upload/import (creates own document) | ✅ | ✅ | ✅ | ❌ 401 |

Additional sharing rules (`src/lib/sharing/service.ts`):
- Recipient must match an existing profile email (404 otherwise).
- Owners cannot invite themselves (400).
- Duplicate invites return 409 Conflict and surface as a toast plus inline message.
- Revoking checks that the share belongs to the route's document before deleting.

Every API error is returned as `{ error: { code, message, fieldErrors? } }` with an HTTP status from the typed error classes (`400`, `401`, `403`, `404`, `409`, `413`, `415`, `500`). Validation failures return `400 VALIDATION_ERROR` with field-level messages; the first message is also shown in a toast by the forms.

## 5. Authentication

### Demo mode
- `POST /api/auth/demo` accepts a seeded `userId`, signs `{ sub, exp }` with HMAC-SHA256, and sets `draftly_demo_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 7-day TTL).
- Token signing and verification live in `src/lib/auth/demo-token.ts`, using `timingSafeEqual` for signature comparison.
- In development, if `DEMO_SESSION_SECRET` is unset, a local-only fallback secret is used. In production the secret is required and token operations fail closed without it; `DRAFTLY_DEMO_MODE=true` is needed to force demo mode when Supabase variables exist.
- The switcher is intentionally passwordless so reviewers can test owner/editor/viewer flows quickly. It is not a production identity system.

### Supabase mode
- `src/lib/supabase/server.ts` creates a cookie-backed server client with `@supabase/ssr`.
- `POST /api/auth/login` signs in with email/password; failures return a generic 401 message.
- `getCurrentUser()` verifies the Supabase session, reads the profile row, and falls back to Auth metadata if the profile trigger has not run.
- All repository and Storage calls use the user-scoped client. The service-role key is never imported into app code; it is used only by `scripts/seed-supabase.ts`.

## 6. Autosave and conflict-resolution state machine

`src/hooks/use-document-autosave.ts` owns the editor's title, save lifecycle, and concurrent-edit safety.

```
           edit (title/content)
  saved ─────────────────────────► unsaved
    ▲                                 │ 900 ms debounce (AUTOSAVE_DELAY_MS)
    │ server confirms        ┌──── saving ────┐
    ├────────────────────────│                 │ request fails
    │                        │ edits arrived   ▼
    │                        │ while in flight error ── Retry ──► saving
    │                        ▼
    │                    unsaved (reschedule 250 ms)
    │
    │ 409 VERSION_CONFLICT  ┌──────────┐  Reload latest  ┌──────────┐
    └───────────────────────│ conflict │────────────────►│ apply     │
      (or poll sees a newer │ (draft   │  Keep my version │ server    │
       version while local  │ kept, no │────────────────►│ snapshot  │
       edits are pending)   │ autosave)│  rebased PATCH   └──────────┘
                            └──────────┘
```

Key behaviors:
- **Only `Saved` after server confirmation.** `pendingRef` holds the last snapshot; `editVersionRef` increments on each edit. If a response comes back for an older edit, the hook stays `unsaved` and schedules another save rather than clearing newer edits.
- **Snapshot payload with base version:** every save PATCHes `title`, `content`, and `baseVersion` (the last server version this editor loaded or confirmed). On success the base version advances to the returned `version`.
- **Stale save (409 `VERSION_CONFLICT`):** the write was rejected, so nothing of the other person's work is lost. Pending local edits stay in memory, autosave stops, and the workspace shows a persistent `ConflictBanner` with two explicit choices: **Reload latest** (discard local draft, apply the server snapshot to title and Tiptap via `setContent(..., { emitUpdate: false })`) or **Keep my version** (re-GET the latest version, then PATCH the local draft with that `baseVersion` — a deliberate, versioned overwrite). Leaving the page is blocked until the conflict is resolved.
- **Live notice:** while an editor is open, the hook checks for newer versions every 5 s (`LIVE_SYNC_INTERVAL_MS`) and immediately on window focus / tab becoming visible. It skips while hidden, saving, resolving, or already in conflict. If the server moved ahead and there are no pending local edits, the newer snapshot is adopted silently and a toast informs the user; if local edits are pending, the conflict state is raised instead. This is polling over the existing authenticated GET route, so it works identically in SQLite demo and Supabase mode with no extra service.
- **Failure recovery:** the pending snapshot is kept, status becomes `error`, the message is shown next to a `Retry` button, and the hook never silently claims success.
- **Navigation safety:**
  - In-app Back calls `flush()`, which cancels timers, waits for in-flight saves, and loops pending snapshots before routing. If saving fails, navigation is blocked with a toast so the user does not lose work.
  - `beforeunload` prompts when edits are pending or saving.
  - `pagehide` and `visibilitychange` (hidden) trigger a `keepalive` flush when the payload is under 60,000 characters (browsers cap keepalive bodies at 64 KB).
  - Unmount performs a best-effort keepalive flush.
- **Title normalization:** on blur, whitespace is collapsed, and an empty title becomes `Untitled document`; the server enforces the same 1–160 character rule.
- **Viewers** (`canEdit=false`) never mark dirty, never schedule saves, and never call the PATCH route.

Tiptap is configured with `immediatelyRender: false` to avoid SSR hydration mismatches. `EditorToolbar` and `WordCount` are mounted only once `editor` exists because `useEditorState` requires a live editor instance.

## 7. Import pipeline

```
Browser UploadDialog/Dropzone
  │ validate extension + size (fast feedback)
  │ XMLHttpRequest upload with progress, cancel, retry
  ▼
POST /api/uploads (Node runtime, multipart FormData)
  │ requireApiUser()
  │ validateImportFile(name, size)                ← authoritative re-check
  │ decode UTF-8 (fatal) or parse DOCX via Mammoth
  │   .txt → paragraphs + soft breaks
  │   .md  → marked lexer → Tiptap nodes
  │   .docx→ Mammoth HTML (images skipped) → parse5 → Tiptap nodes
  │ reject empty/no-text results
  │ validate Tiptap content envelope + 1.5 MB bound
  │ create document (normal service path, actor owns it)
  │ store original file (local data/uploads or Supabase Storage)
  │ insert attachments row
  │ on storage/DB failure: delete stored object + created document
  ▼
201 DocumentDetail → client navigates to /documents/[id]
```

- Supported types: `.txt`, `.md`, `.docx`; max 2 MB per file (`UPLOAD_LIMITS`).
- Markdown supports headings, paragraphs, bold/italic/strike, inline code, fenced code blocks, bulleted/ordered lists, blockquotes, links, and horizontal rules. Links are restricted to `http:`, `https:`, `mailto:`, and `#` anchors.
- DOCX uses `mammoth.convertToHtml` with a custom image converter that drops embedded images, then a `parse5` HTML tree walker builds Tiptap JSON (headings, lists, quotes, emphasis, links, code blocks).
- Imported files are stored as attachments for provenance and removed when the document is deleted (`deleteStoredAttachments`). Local deletion guards against path traversal by resolving against the upload directory.
- DOCX parsing is tested with a real OOXML ZIP built by `tests/docx-fixture.ts` (including `numbering.xml` so Mammoth emits lists), not a mocked parser.

## 8. Frontend data flow

- **Dashboard:** the server component resolves the user/view/demo accounts, then `DashboardWorkspace` uses `useDocuments()` (React Query) to fetch `/api/documents`. Create updates the cache optimistically before navigating; rename/delete invalidate the list. Search, view filtering, and sorting run client-side over the user's accessible documents.
- **Editor:** the server component loads the full document. `DocumentWorkspace` wires `useDocumentAutosave` to `EditorHeader`, `DocumentEditor`, and `ShareDialog`. After each confirmed save, the documents list query is invalidated so returning to the dashboard shows fresh titles/excerpts/order.
- **Sharing:** the dialog owns its own form (React Hook Form + Zod resolver), shares query, mutation state, error message, and nested revoke confirmation. The page only decides whether the dialog is open. The collaborator list shows a skeleton while loading, a retry action on failure, and only reveals demo quick-add chips once shares have loaded.
- **Navigation:** all UI routes are centralized in `src/lib/routes.ts`; all API routes are centralized in `src/lib/api/routes.ts`.
- **Theme:** `next-themes` toggles a `.dark` class; tokens are defined once in `src/app/globals.css` with warm ivory/ink/brand values in OKLCH.

## 9. Key decisions and trade-offs

| Decision | Why | Cost / limitation |
| --- | --- | --- |
| Dual repository with SQLite demo mode | Reviewable with zero cloud credentials while keeping real server persistence and the Supabase production path | Two adapters to keep in sync; SQLite path has no RLS, so service tests matter more |
| Service-layer authorization + RLS | Same rules in both modes; defense in depth for Postgres | Some authorization logic is expressed twice (services and SQL policies) |
| Full snapshot autosave with optimistic concurrency (`baseVersion` → `version`) + polling live notice | Prevents silent data loss when two people edit at once, works on both SQLite and Supabase with no extra service, and keeps the existing JSONB Tiptap storage | No CRDT/OT: overlapping edits are resolved manually via Reload latest / Keep my version rather than merged; live notice latency is up to ~5 s (or immediate on focus) and polls the full document; "Keep my version" deliberately overwrites the other editor's changes |
| No route-level `loading.tsx` for `/documents/[id]` | Allows a real HTTP 404 before the response streams | Client-side navigation shows the previous page briefly while the RSC payload loads (fast locally) |
| Markdown → Tiptap lexer, DOCX via Mammoth + parse5 | Preserves document structure instead of dumping plain text | Only a deliberate subset of Markdown/HTML is mapped; DOCX images are skipped |
| Store original imports as attachments | Provenance and a real Storage path; deletion cleans up objects | No attachment browser UI yet |
| Client-side search/filter | Instant feedback and less API surface for a personal library | Not suitable for very large libraries without server pagination/search |

## 10. Verification strategy

- **Unit/integration (Vitest, 27 tests across 5 files):**
  - `tests/autosave.test.tsx` — debounce with `baseVersion`, server-confirmed saved state, failure + retry recovery, flush-before-navigation, read-only viewers, stale-save conflict handling (draft kept, no further autosave, flush refused), Keep my version rebasing, Reload latest, idle remote adoption with rebased next save, poll-raised conflict, and title normalization.
  - `tests/concurrency.test.ts` — stale save rejected with `VersionConflictError` details while the first editor's content survives, version bumping for title-only/content-only/unconditional writes, versions in lists, and the legacy-database `version` column migration.
  - `tests/sharing-and-permissions.test.ts` — role boundaries, outsider 404s, invite/duplicate/self-invite rules, revoke + re-invite, delete rules, list visibility, rich-text save/reopen, and empty-document defaults.
  - `tests/imports.test.ts` — validation/title/sanitization, plain text, Markdown structure (including nested lists), HTML mapping, real DOCX and Markdown import through the import service, unreadable/empty rejection, and storage-failure rollback.
  - `tests/demo-token.test.ts` — token round trip, tampered/expired/wrong-secret rejection, and validation schemas for shares, logins, and document updates.
- **HTTP concurrency checks:** 16 requests against the production server confirmed versioned create/save, 409 `VERSION_CONFLICT` with `currentVersion`/`updatedAt`, preserved first-writer content, retry with the fresh version, stale title-only rejection, invalid `baseVersion` validation (400), unconditional writes, 401 unauthenticated, 404 after share revocation, and versions in list responses.
- **Static checks:** `tsc --noEmit`, ESLint (Next config), production `next build`.
- **Browser smoke (Playwright/Chromium):** 45 checks across login, dashboard, create/edit/autosave/reload, share invite/duplicate/revoke, editor and viewer views, API 403 enforcement, Markdown import, unsupported file rejection, rename/delete, search/views, dark mode, mobile 390 px overflow, and 404. Screenshots in `docs/screenshots/` came from a clean seeded database.

## 11. If this continued

1. Automate the Supabase path (RLS matrix, Storage upload/cleanup, version trigger) in CI against a local stack or project branch.
2. Move to a realtime collaborative model (Yjs/Liveblocks/Supabase Realtime broadcast) with presence and cursors so simultaneous edits merge instead of resolving through the conflict banner.
3. Server-side search/pagination and document history/version snapshots.
4. Realtime share updates so an open viewer/editor session reacts when access changes.
5. E2E automation in CI (Playwright suite) plus component tests for dialogs and toolbar.

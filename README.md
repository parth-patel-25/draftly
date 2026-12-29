# Draftly

**A quiet, AI-native document workspace for turning rough thoughts into shared plans.**

Draftly is a full-stack [Next.js](https://nextjs.org) application built for the Ajaia LLC hiring assessment. It pairs a focused rich-text editor and calm editorial interface with real server-side persistence, file import, role-based sharing, and server-enforced permissions.

**Live deployment:** [https://draftly-eta-six.vercel.app/](https://draftly-eta-six.vercel.app/) (Vercel + hosted Supabase — sign in with `parth@draftly.demo` / `draftly-demo-2026`)  
**Repository:** [https://github.com/parth-patel-25/draftly](https://github.com/parth-patel-25/draftly)

![Draftly dashboard](docs/screenshots/dashboard.png)

## Quick start

**Prerequisites:** Node.js 22.5+ (tested on Node 26.7.0; `node:sqlite` is required for the local demo adapter) and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No external services are required for local review: without Supabase credentials, Draftly runs in **demo mode**, creates `data/draftly.db` on first request, and seeds three accounts plus six sample documents.

### Demo accounts

| Account | Name | Role in seeded workspace |
| --- | --- | --- |
| `parth@draftly.demo` | Parth Patel | Primary account — owns four documents and shares them |
| `alex@draftly.demo` | Alex Rivera | Collaborator — editor on one document, viewer on another, owns two |
| `maya@draftly.demo` | Maya Chen | Teammate — no shared documents yet (useful for invite/revoke tests) |

Demo sign-in is passwordless by design so a reviewer can switch accounts and test both sides of a share in seconds. Use the account menu in the sidebar (or editor header) to switch. In Supabase mode the same accounts use `DRAFTLY_DEMO_PASSWORD` (default `draftly-demo-2026`).

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server on port 3000 |
| `npm run build && npm run start` | Production build and server (set `DEMO_SESSION_SECRET` in demo mode) |
| `npm run check` | TypeScript, ESLint, and Vitest in one pass |
| `npm run test` | Vitest suite (20 tests across 4 files) |
| `npm run seed:supabase` | Create demo Auth users and seed documents/shares in Supabase |

`npm run start` runs with `NODE_ENV=production`, where demo-mode sign-in requires `DEMO_SESSION_SECRET` in `.env.local` (generate one with `openssl rand -base64 32`); without it, use `npm run dev` or configure Supabase.

To reset the local demo data, stop the server and delete `data/draftly.db*` and `data/uploads/`; the seed runs again on the next request.

## What is implemented

### Authentication and workspace access
- Server-rendered session checks on every page and API route.
- **Demo mode:** signed, HTTP-only HMAC session cookie over three seeded accounts (`DEMO_SESSION_SECRET` is mandatory when `NODE_ENV=production`).
- **Supabase mode:** email/password sign-in through `@supabase/ssr`; activates automatically when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set (or force demo mode with `DRAFTLY_DEMO_MODE=true`).
- Clean login stage with automatic light/dark theme support and server redirects from protected routes.

### Dashboard and library
- Greeting, document counts, search (`/` shortcut), all/shared/recent views, spotlight for the most recent document, and a responsive document list.
- Create, rename, and delete documents with validation, inline errors, and toast feedback.
- Optimistic-feeling React Query cache updates and focused loading/error/empty states.
- Desktop sidebar and mobile navigation sheet that adapt down to 390 px without horizontal overflow.

### Rich-text editor and autosave
- Tiptap editor with headings 1–3, bold, italic, underline, bulleted/numbered lists, blockquotes, four alignments, undo/redo, and clear formatting.
- Inline title editing, word count, owner/permission metadata, and a read-only presentation for viewers.
- Debounced autosave (900 ms) with explicit `Saved`, `Saving…`, `Unsaved changes`, `Couldn't save` + `Retry`, and `Needs review` (conflict) states.
- **Conflict-safe concurrent editing:** every save carries the document `baseVersion`; if someone else saved first the server rejects the stale write with `409 VERSION_CONFLICT` instead of overwriting. Local edits stay in memory and a conflict banner offers **Reload latest** (load the newer version) or **Keep my version** (explicitly overwrite with your draft).
- **Live notice:** an open editor checks for newer versions every 5 seconds and on window focus. If you are idle it adopts the newer version automatically (with a toast); if you have unsaved edits it raises the conflict banner instead.
- Failure recovery keeps pending edits; `flush()` saves before in-app back navigation; `beforeunload` guards tab close, and `pagehide`/`visibilitychange` send keepalive saves for normal-sized documents.
- Unknown or inaccessible document IDs return a real HTTP 404 and the branded not-found page.

### Sharing and permissions
- Owner-only share dialog to invite by email as **Can view** or **Can edit**, with inline validation, duplicate-invite handling, demo quick-add chips, collaborator list, and two-step revoke confirmation.
- Authorization is enforced in the service layer on the server for every read, write, delete, and share change — not just hidden in the UI. Viewers get `403` on updates and non-owners get `403` on share management.
- Supabase migrations add defense-in-depth Row Level Security policies and immutable-ownership triggers.
- Both collaborators and owners see the right UI: editors get the toolbar but no Share button; viewers get a read-only notice and no formatting toolbar.

### File import
- Import `.txt`, `.md`, and `.docx` files up to 2 MB via the Upload dialog or drag and drop.
- Client-side validation with XHR upload progress, cancel, retry, and server-side re-validation.
- Markdown supports headings, paragraphs, emphasis, lists, blockquotes, code blocks, inline code, links, and horizontal rules; `.txt` preserves paragraphs and line breaks; `.docx` converts through Mammoth with headings, lists, quotes, emphasis, and links intact (embedded images are skipped deliberately).
- Imports create a normal editable document, store the original file as an attachment, and roll back cleanly if storage fails.
- Browser validation is convenience only: extension, size, UTF-8 decoding, DOCX readability, empty-content, and Tiptap content-size checks all run again on the server.

### Craft, accessibility, and design
- Warm ivory paper, deep warm ink, a restrained terracotta brand accent, Instrument Serif display type, Geist UI type, and custom CSS-variable tokens for light and dark themes — no default purple gradients or emoji icons.
- Accessible names on icon buttons, focus-visible rings, keyboard-operable menus/dialogs, `aria-pressed` toolbar state, `role="status"` save status, and semantic landmarks.
- Loading skeletons, form error messaging with `aria-invalid`, and a custom 404 and error boundary.

## Screenshots

| Login | Editor |
| --- | --- |
| ![Login](docs/screenshots/login.png) | ![Editor](docs/screenshots/editor.png) |

| Sharing dialog | Dark dashboard |
| --- | --- |
| ![Sharing dialog](docs/screenshots/sharing.png) | ![Dark dashboard](docs/screenshots/dashboard-dark.png) |

| Editor in dark mode | Mobile dashboard |
| --- | --- |
| ![Dark editor](docs/screenshots/editor-dark.png) | ![Mobile dashboard](docs/screenshots/dashboard-mobile.png) |

## Architecture at a glance

```
Next.js App Router pages + client components
        │  React Query, fetch helpers, Tiptap
        ▼
Route Handlers (/api/documents, /api/uploads, /api/auth/*)
        │  Zod validation ─► service layer (authorization decisions)
        ▼
DraftlyRepository interface
        ├── LocalRepository  → node:sqlite (demo mode, file or :memory:)
        └── SupabaseRepository → Postgres + RLS with the user's session
```

Draftly runs one application through two storage adapters. Keeping authorization in the service layer means the demo SQLite adapter and the Supabase adapter apply the same rules, while RLS adds a second boundary in production. Read [ARCHITECTURE.md](ARCHITECTURE.md) for the data model, authorization matrix, autosave state machine, import pipeline, and trade-offs.

## Supabase mode

The Supabase adapter, SQL migrations, Storage policies, and seed script are included for deployment:

1. Create a Supabase project and run these migrations in order in the **SQL Editor** (or apply them with `supabase db push`):
   - `supabase/migrations/202612290001_init.sql` — tables, RLS, triggers
   - `supabase/migrations/202612290002_storage.sql` — private `draftly-uploads` bucket + policies
   - `supabase/migrations/202612290003_document_versions.sql` — `version` column + trigger for conflict-safe saves (run this on existing projects too, then redeploy)
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` (make sure `DRAFTLY_DEMO_MODE` is not set).
3. Add `SUPABASE_SERVICE_ROLE_KEY` temporarily and run `npm run seed:supabase` to create the three Auth accounts (`parth@draftly.demo`, `alex@draftly.demo`, `maya@draftly.demo`; default password `draftly-demo-2026`) and the seeded documents/shares.
4. Restart the app. Login now uses the Supabase Auth email/password form, data goes through Postgres with RLS, and original imports are stored in the private `draftly-uploads` bucket.

See [supabase/README.md](supabase/README.md) for the detailed steps. **Verification status:** the Supabase path (migrations, Storage policies, seed script, email/password Auth, and RLS-backed reads/writes) has been verified against a hosted Supabase project; the local SQLite demo path is also verified end to end. An optional Supabase CLI local config (`supabase/config.jsonc`) is included, but `npx supabase start` needs Docker socket access. See [SUBMISSION.md](SUBMISSION.md) for the status of every deliverable.

## Project structure

```
src/
├── app/
│   ├── (auth)/login/            Login page (demo switcher or Supabase form)
│   ├── (dashboard)/dashboard/   Library page + loading skeleton
│   ├── (dashboard)/documents/[id]/ Editor page (server-loaded, 404-aware)
│   ├── api/                     Auth, documents, shares, uploads route handlers
│   ├── error.tsx, not-found.tsx Global error and 404 boundaries
│   └── globals.css              Design tokens, theme, editor surface
├── components/
│   ├── auth/ dashboard/ editor/ imports/ sharing/ layout/ ui/
├── hooks/                       use-documents, use-document-autosave
├── lib/
│   ├── api/                     fetch client, guards, error envelope, route table
│   ├── auth/                    demo token signing + session helpers
│   ├── data/                    repository interface + local/Supabase adapters
│   ├── documents/ sharing/      domain services, authorization, builders
│   ├── imports/                 validation + txt/md/docx → Tiptap parsers
│   ├── uploads/                 local/Supabase Storage persistence
│   └── validations/             Zod schemas
├── types/                       shared domain and API types
tests/                           Vitest suites + DOCX fixture builder
supabase/migrations/             SQL schema, RLS, triggers, storage policies
scripts/seed-supabase.ts         Auth + data seed for Supabase
docs/                            Feature, component, hook, and API references
```

## Testing and verification

```bash
npm run check   # tsc --noEmit && eslint . && vitest run
npm run build   # production build
```

Latest local verification:
- `npm run check`: passed — 5 test files, 27 tests (autosave + conflict resolution, optimistic concurrency, sharing/permissions, import parsers, demo token signing).
- `npm run build`: passed — all routes compiled with no build warnings.
- Concurrency HTTP checks against the production server: 16/16 passed — versioned saves, stale-save `409 VERSION_CONFLICT` with `currentVersion`/`updatedAt`, first writer's content preserved, retry on the fresh version, invalid `baseVersion` rejected with `400`, conditional writes without `baseVersion`, and version visibility in lists.
- Earlier browser smoke run (Playwright + Chromium, 1440×900 and 390×844): 45/45 checks passed against the production build (`next start`) across login, dashboard, create/autosave/reload, sharing invite/duplicate/revoke, editor and viewer roles, 403 enforcement, Markdown import, unsupported file rejection, rename/delete, search/views, dark mode, mobile overflow, and 404. That run predates the conflict-resolution UI, which is covered by the hook/unit tests and HTTP checks rather than a browser pass.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — system design, data model, auth model, autosave, imports, trade-offs.
- [AI_WORKFLOW.md](AI_WORKFLOW.md) — how AI assistance was directed, verified, and bounded.
- [SUBMISSION.md](SUBMISSION.md) — deliverable status, what is verified vs. pending, known limitations.
- [WALKTHROUGH_URL.txt](WALKTHROUGH_URL.txt) — walkthrough status and a short manual tour script.
- [docs/features.md](docs/features.md), [docs/components.md](docs/components.md), [docs/hooks.md](docs/hooks.md), [docs/api.md](docs/api.md) — implementation references.

## Known limitations

- Concurrent editing is conflict-safe but not CRDT/OT-based: there are no live cursors/presence and overlapping edits are not auto-merged. The second saver gets a conflict banner (Reload latest / Keep my version), and idle editors pick up newer versions via a 5-second poll or focus check rather than a push channel. "Keep my version" intentionally overwrites the other editor's saved changes.
- The hosted Supabase project and the live Vercel deployment need `supabase/migrations/202612290003_document_versions.sql` applied and a redeploy for conflict-safe saving to work there (local demo mode works immediately).
- The live deployment at https://draftly-eta-six.vercel.app/ runs Next.js on Vercel with hosted Supabase (Auth, Postgres, Storage). The local SQLite demo store is only for running without Supabase credentials. See [SUBMISSION.md](SUBMISSION.md) for the walkthrough-video status and remaining gaps.
- Imported originals are stored and removed with their document, but there is no attachment browser UI. DOCX embedded images are skipped.
- Demo mode is a review mechanism, not production authentication; never enable it in production without `DEMO_SESSION_SECRET`.
- Document search is client-side over the signed-in user's accessible documents; there is no pagination yet.

## License

Private assessment project — not licensed for redistribution.

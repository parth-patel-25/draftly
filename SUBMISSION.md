# Draftly — Submission

**Candidate:** Parth Patel  
**Assessment:** Ajaia LLC — AI-Native Document Workspace  
**Date:** December 29, 2026  
**Live deployment:** https://draftly-eta-six.vercel.app/  
**Repository:** https://github.com/parth-patel-25/draftly

Draftly is a full-stack, AI-native collaborative document workspace built with Next.js App Router, React 19, strict TypeScript, Tailwind CSS v4, shadcn/ui (Radix), Tiptap, React Query, Zod, and Vitest. It is deployed on Vercel with hosted Supabase (Postgres, Auth, Storage, RLS, and the seed script), and also includes a locally runnable demo workspace backed by real server-side SQLite persistence for review without external services.

![Draftly dashboard](docs/screenshots/dashboard.png)

---

## 1. Deliverable status

| Deliverable | Status | Notes |
| --- | --- | --- |
| Working full-stack application | ✅ **Verified locally** | `npm run dev` and seeded demo workspace exercised in a real browser |
| Persistence | ✅ **Verified locally** | Local SQLite repository (`node:sqlite`, `data/draftly.db`) and local upload storage |
| Demo authentication | ✅ **Verified locally** | Passwordless account switcher with signed HTTP-only cookie; `parth@draftly.demo`, `alex@draftly.demo`, `maya@draftly.demo` |
| Supabase Auth/Postgres/Storage adapter | ✅ **Verified against hosted Supabase** | Both migrations applied on a hosted project, `npm run seed:supabase` created the three Auth users and seeded workspace, and email/password sign-in with Supabase-backed reads/writes was confirmed working |
| Dashboard / library | ✅ **Verified locally** | Greeting, counts, search, all/shared/recent views, spotlight, create/rename/delete |
| Rich-text editor | ✅ **Verified locally** | Tiptap with bold, italic, underline, H1–H3, lists, blockquote, alignment, undo/redo, clear formatting, title editing, word count |
| Debounced autosave | ✅ **Verified locally** | 900 ms debounce, Saved/Saving/Unsaved/Error states, Retry recovery, flush before back navigation, beforeunload + keepalive hooks; unit tested |
| File import (`.txt`, `.md`, `.docx`) | ✅ **Verified locally** | Drag/drop + picker, validation, upload progress, cancel, retry, server re-validation, content conversion, original stored as attachment, rollback on failure |
| Sharing dialog + roles | ✅ **Verified locally** | Invite by email as Can view / Can edit, duplicate/self/unknown-user handling, collaborator list, revoke confirmation |
| Server-side authorization | ✅ **Verified locally** | Service-layer checks for every action; viewer PATCH and non-owner share list confirmed `403`; outsiders get `404` |
| Row Level Security + migrations | ✅ **Verified against hosted Supabase** | `supabase/migrations/202612290001_init.sql` and `202612290002_storage.sql` executed on hosted Postgres; the app ran correctly against them with RLS-enabled queries and Storage |
| `.env.example` | ✅ **Complete** | Demo and Supabase variables documented with safe defaults |
| Automated tests | ✅ **Passing** | 4 files, 20 Vitest tests |
| `README.md` | ✅ **Complete** | Setup, accounts, features, screenshots, architecture summary, limitations |
| `ARCHITECTURE.md` | ✅ **Complete** | Data model, authorization matrix, autosave, imports, trade-offs |
| `AI_WORKFLOW.md` | ✅ **Complete** | How AI was used, guardrails, verification loop, issues found and fixed |
| `SUBMISSION.md` | ✅ **This file** | Deliverable status and honest gaps |
| `WALKTHROUGH_URL.txt` | ⚠️ **Pending recording** | The candidate will record the walkthrough and replace the placeholder URL; the file currently includes a manual tour |
| Hosted deployment URL | ✅ **Live on Vercel** | https://draftly-eta-six.vercel.app/ — Next.js on Vercel with hosted Supabase (see §5) |

---

## 2. How to run locally

**Requires:** Node.js 22.5+ (the local demo adapter uses `node:sqlite`; tested on Node 26.7.0) and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- No Supabase values are needed for local review. The first request creates and seeds `data/draftly.db`.
- Sign in with **Parth Patel** (`parth@draftly.demo`) — the primary account. Use the account menu to switch to **Alex Rivera** or **Maya Chen** without reloading credentials.
- To reset the workspace: stop the dev server, remove `data/draftly.db*` and `data/uploads/`, then restart.

**Production build check:**

```bash
npm run build
DEMO_SESSION_SECRET="$(openssl rand -base64 32)" npm run start
```

`npm run start` sets `NODE_ENV=production`, so demo-mode sign-in requires `DEMO_SESSION_SECRET` (otherwise use `npm run dev` or configure Supabase). For a real deployment, configure Supabase (see §4) rather than relying on the local filesystem demo store, which is not durable on serverless hosts.

---

## 3. Verification performed

All results below are from this machine on December 29, 2026.

| Check | Result |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | ✅ Passed |
| `npm run lint` (`eslint .`) | ✅ Passed |
| `npm run test` (Vitest) | ✅ 4 files, 20 tests passed |
| `npm run build` (Next.js 16.5.3) | ✅ Passed, warning-free |
| `npm run start` production server | ✅ Verified locally with `DEMO_SESSION_SECRET` set |
| Playwright/Chromium browser smoke (ad hoc, not committed) | ✅ 45/45 checks passed at 1440×900 and 390×844 against the production build |
| Supabase mode against a hosted project (manual, candidate) | ✅ Migrations applied, seeding succeeded, seeded accounts signed in, and workspace/editor/sharing/import flows worked against Supabase Postgres, Auth, and Storage |

**Test coverage in the repository:**
- `tests/autosave.test.tsx` (5 tests) — debounce, server-confirmed saved state, failure + retry recovery, flush before navigation, read-only viewers, title normalization.
- `tests/sharing-and-permissions.test.ts` (3 tests) — viewer/editor/owner/outsider boundaries, invite validation and duplicate/self rules, revoke and re-invite, owner-only delete, list visibility, rich-text persistence across save/reopen, empty-document defaults.
- `tests/imports.test.ts` (9 tests) — file validation, title and filename sanitization, plain-text mapping, Markdown structure and nested lists, Mammoth-style HTML mapping, real `.docx` OOXML import end to end, Markdown import, unreadable/empty rejection, storage-failure rollback.
- `tests/demo-token.test.ts` (3 tests) — demo token round trip, tamper/expiry/wrong-secret rejection, share/login/update validation schemas.

**Browser smoke scenarios (45 checks):** demo login ordered Parth → Alex → Maya; dashboard seeded with 6 documents; create document and open editor; unsaved/saving/saved status transitions; toolbar formatting; title/content persistence via API after reload; share dialog validation; invite as editor; duplicate invite rejection; revoke with confirmation; close dialog; switch account to Alex; editor role toolbar and editing; edit visible to Parth; switch Alex to viewer; viewer read-only UI; API `403` for viewer PATCH and non-owner share list; Markdown import creating an editable document with heading/list/blockquote; unsupported `.exe` rejection; delete imported document and `404` afterwards; rename document; search empty state; shared-view filtering; dark mode on dashboard and editor; mobile dashboard/sidebar/editor/share at 390 px with zero horizontal overflow; unknown document returns HTTP 404.

Screenshots from a clean seeded database are in `docs/screenshots/`.

---

## 4. Supabase setup (implemented and verified against a hosted project)

The production backend path is implemented and was verified against a hosted Supabase project created from the Supabase Dashboard on December 29, 2026. No local Docker stack is required for this path.

Steps (Dashboard path used for verification):

1. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In **SQL Editor**, run `supabase/migrations/202612290001_init.sql`, then `supabase/migrations/202612290002_storage.sql` (or apply them with the Supabase CLI: `supabase db push`).
3. Copy the project URL and anon key into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Add `SUPABASE_SERVICE_ROLE_KEY` temporarily and run `npm run seed:supabase` to create `parth@draftly.demo`, `alex@draftly.demo`, and `maya@draftly.demo` (default password `draftly-demo-2026`, override with `DRAFTLY_DEMO_PASSWORD`) plus the seeded documents and shares.
5. Start the app with `DRAFTLY_DEMO_MODE` unset. `getAuthMode()` switches to Supabase Auth, login shows the email/password form, all queries run with the user's session under RLS, and imports go to the private `draftly-uploads` bucket.
6. Keep `SUPABASE_STORAGE_BUCKET` aligned with the storage migration if you change the bucket name from `draftly-uploads`.

What was verified against the hosted project:
- Both migrations executed cleanly on hosted Postgres; the private `draftly-uploads` bucket and its policies are in place.
- `npm run seed:supabase` created the three Auth users, profiles, six documents, and four shares.
- Email/password sign-in worked for the seeded accounts and the dashboard showed the seeded workspace.
- Editing/autosave persistence, reopening, sharing, viewer/editor permissions, and file imports worked in Supabase mode.
- The Supabase adapter (`src/lib/data/supabase/supabase-repository.ts`) and cookie-based server client (`src/lib/supabase/server.ts`) run through the same service layer as demo mode; the service-role key is excluded from runtime app code.

Optional local stack: `supabase/config.jsonc` and `supabase/.gitignore` are checked in for the Supabase CLI (v3.8.0 generates `config.jsonc`). `npx supabase start` requires a running Docker daemon with socket access and pulls the Supabase images; it is not needed when using a hosted project.

Not separately automated: the hosted verification was performed manually rather than in CI, and Next.js cookie refresh behind a custom domain/CDN proxy was not exercised.

---

## 5. Deployment

**Deployment status: DEPLOYED on Vercel with hosted Supabase.**

```
LIVE_URL: https://draftly-eta-six.vercel.app/
```

What was deployed:
- Next.js 16.5.3 app imported from `https://github.com/parth-patel-25/draftly` into Vercel.
- Hosted Supabase project configured from the Dashboard (SQL migrations applied, demo accounts and workspace seeded with `npm run seed:supabase`).
- Vercel environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_STORAGE_BUCKET` — no `DRAFTLY_DEMO_MODE`, no service-role key in the runtime.

Live checks (December 29, 2026):
- `GET /` returns `307` → `/login`.
- `GET /login` returns `200` with the Supabase email/password form ("Sign in to your workspace").
- `GET /api/documents` unauthenticated returns `401`.
- Sign in on the live URL with a seeded account (`parth@draftly.demo` / `draftly-demo-2026`, see §4) to review library, editor/autosave, sharing, roles, and imports.

To redeploy from scratch:
1. Complete Supabase setup from §4.
2. Import `https://github.com/parth-patel-25/draftly` into Vercel (Next.js 16.5.3; Node 22+).
3. Set the environment variables from `.env.example` (do **not** set `DRAFTLY_DEMO_MODE=true`; set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_STORAGE_BUCKET`; omit `SUPABASE_SERVICE_ROLE_KEY` from runtime since seeding is done separately).
4. Deploy and smoke-test login, library, editing, import, and sharing on the deployed URL.

The production build was verified locally with `npm run build`; the local SQLite demo store is filesystem-backed and is intended for local review, not serverless production persistence.

---

## 6. Pending, partial, and intentionally out-of-scope items

**Pending**
- Screen-recorded walkthrough video — the candidate will record it and replace the placeholder in `WALKTHROUGH_URL.txt`.

**Partial / deliberate trade-offs**
- **No realtime collaboration or presence.** Editors/viewers do not receive live updates when another account changes a document or access; reload/refetch is required. The brief required collaborative permissions and sharing, which are implemented; realtime co-editing was outside the 4–6 hour scope.
- **Last-write-wins saves.** Autosave sends full title + content snapshots without optimistic concurrency; concurrent edits can overwrite each other.
- **DOCX images are skipped** deliberately during import; headings, lists, quotes, emphasis, links, and text structure are preserved. Imported originals are stored as attachments but there is no attachment browser/download UI.
- **Search and library views are client-side** over the user's accessible documents; no server pagination.
- **Demo mode is a review mechanism, not production auth.** It is passwordless by design and requires `DEMO_SESSION_SECRET` in production; the local demo store writes to disk (`data/`), which is ephemeral on serverless platforms.
- **Smoke automation is not committed.** The 45-check Playwright script was run from a temporary directory against the dev server and is not part of `npm run check` because Playwright is not a project dependency in this starter. The committed test suite covers domain logic, imports, and autosave.
- **Starter rules vs. structure:** The starter `AGENTS.md` described `src/features` and `src/shared` folders; the app keeps the existing `src/components`, `src/hooks`, `src/lib`, and `src/app` layout while following the rules' validation, logging, routing, and commit conventions.

**Not implemented (not required by the brief)**
- Comments, suggestions/track changes, version history, export to PDF/DOCX, templates, notifications, account settings, real user registration/password reset UI.

---

## 7. Suggested review path (5 minutes)

On the live deployment (https://draftly-eta-six.vercel.app/), start at `/login` and sign in with the seeded email and password (`parth@draftly.demo` / `draftly-demo-2026`); use **Back to sign in** from the account menu to switch users. For the local demo mode described below, open `/login` and click **Parth Patel**.

1. Open `/login` (click **Parth Patel** in local demo mode, or sign in with email/password on the live deployment) → view the dashboard (search, views, spotlight).
2. Open **Q3 Product Strategy** → try formatting, edit the title/content → watch `Unsaved changes` → `Saving…` → `Saved`; reload to confirm persistence.
3. Open **Share** on a document you own → invite `alex@draftly.demo` as Viewer, try a duplicate invite, revoke, re-invite as Editor.
4. Switch to **Alex Rivera** from the account menu → open the shared document → confirm toolbar and editing; have Parth switch Alex to Viewer and confirm the read-only state and `403` on direct API writes.
5. Back on the dashboard, use **Upload** to import a `.md`, `.txt`, or `.docx` file (or drag/drop) → confirm the converted document opens; try an unsupported file.
6. Toggle dark mode and resize to mobile width; visit a non-existent `/documents/<uuid>` to see the branded 404.

Both the live deployment and local Supabase mode use the email/password form; only local demo mode (no Supabase env vars) shows the demo account buttons.

---

## 8. Next steps with more time

1. Add automated Supabase RLS/Storage integration tests (local stack or CI project), storage-cleanup assertions, and seeding in CI.
2. Add optimistic concurrency and realtime collaboration (presence, cursors, live share revocation).
3. Commit a Playwright E2E suite and wire `npm run check` into CI.
4. Add server-side search/pagination, document history, and attachment management.
5. Record and publish the walkthrough video, and add a CI/CD smoke check for the deployed URL.

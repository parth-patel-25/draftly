# AI Workflow

Draftly was built with an **AI coding agent (OpenCode) paired with the candidate** in a terminal-first loop. This document records how the work was directed, what the AI did, where human judgment set the direction, how output was verified, and where the process fell short. It is written to be useful to the next person who opens this repository with an AI assistant.

## 1. Division of responsibility

| Area | Human direction | AI contribution |
| --- | --- | --- |
| Scope and requirements | Provided the Ajaia assessment brief and delivery constraints (4–6 hour scope, required stack and features, honesty about partial work) | Broke the brief into phases, proposed architecture, tracked remaining work |
| Product and design taste | Explicit constraints: premium minimal SaaS, warm/editorial and unique, **no AI-slop purple gradients**, no emoji icons, centralized tokens, light/dark, accessible, responsive; commit after every feature/phase | Proposed the paper/ink/terracotta system, Instrument Serif + Geist pairing, token structure, and implemented every screen against it |
| Engineering decisions | Asked clarifying questions where needed; required real persistence and no fabricated credentials | Chose the dual-adapter design (local SQLite demo mode + Supabase production path), service-layer authorization + RLS, import pipeline, autosave state machine |
| Implementation | Reviewed intermediate results and priorities | Wrote application code, migrations, tests, docs, and ran verification commands |
| Verification and reporting | Final call on what to claim; set up the hosted Supabase project from the Dashboard, applied migrations, ran the seed script, and confirmed the Supabase mode worked | Ran typecheck, lint, tests, production build, curl checks, and Playwright browser smoke; reported unverified items explicitly and later updated the docs to match the candidate's hosted Supabase verification |

No code, migration, or deployment credential was invented for Supabase or hosting. Because no Supabase project or Docker daemon was available to the AI, it did not pretend the cloud path was tested; it built a real local persistence mode so the application could still be exercised end to end. Afterward the candidate created a hosted Supabase project through the Dashboard, ran both migrations, ran `npm run seed:supabase`, and confirmed the Supabase mode (email/password sign-in, seeded workspace, editing, sharing, imports) working. The candidate then deployed the repository to Vercel with that hosted Supabase project at https://draftly-eta-six.vercel.app/. The AI did not run the hosted Supabase or Vercel steps itself; it verified that the live deployment responds (`/` → `307 /login`, `/login` → `200` with the Supabase sign-in form, unauthenticated `/api/documents` → `401`) and updated `SUBMISSION.md`, `README.md`, `supabase/README.md`, and these notes to reflect the candidate's confirmation.

## 2. Working method

The work moved in small, committed phases rather than one large drop:

1. **Foundation** — inspect the starter, settle stack versions, define design tokens, types, repository interface, SQLite + Supabase adapters, auth, Zod schemas, service layer, route handlers, RLS migrations, seed data, and tests.
2. **Login and library** — build the login stage (demo switcher + Supabase form), dashboard shell, document list, search, spotlight, create/rename/delete dialogs, and the import pipeline with real `.txt`/`.md`/`.docx` tests.
3. **Editor and sharing** — Tiptap editor, formatting toolbar, title editing, autosave hook and status UI, share/invite/revoke dialogs, viewer read-only mode, not-found/error boundaries, favicon.
4. **Verification and hardening** — full Playwright smoke against a fresh seeded database, mobile and dark mode screenshots, fix the issues it found, add autosave tests, confirm production build.
5. **Documentation** — replace the stale starter README and docs with product, architecture, workflow, API, and submission documentation; capture clean screenshots from a reset database.

Each phase ended with a single-line imperative commit (for example `✨ feat: add data layer, auth, document APIs, sharing rules, and RLS`). Commits contain no AI co-author attribution.

## 3. Guardrails that shaped the output

- **Project rules in `AGENTS.md`:** strict TypeScript, no `any`, Zod validation for every input, centralized API/UI route constants, logger instead of `console.*`, Tailwind tokens and responsive units, feature-owned state, modal-owned internal workflows, and single-line commits. Where the starter rules assumed a different folder layout (`src/features/...`), the existing `src/components` + `src/lib` + `src/app` structure was kept and the principles were applied in place.
- **Design constraints from the user:** centralized CSS variables in `src/app/globals.css`, warm paper/ink/terracotta palette, editorial serif display type, icon-only controls with accessible labels, no purple-gradient or emoji shortcuts.
- **Truthfulness constraints:** report what was actually run. The walkthrough-video item remains marked as pending in `SUBMISSION.md` rather than described as complete; the hosted-Supabase verification and Vercel deployment are documented as candidate-completed steps, separate from the AI-run checks (the AI only confirmed the live URL's HTTP responses).
- **Security posture:** never trust client checks; every write path re-validates with Zod and re-checks authorization server-side. RLS and an immutable-owner trigger back up the Supabase path. Demo cookies are HMAC-signed and fail closed in production without `DEMO_SESSION_SECRET`.

## 4. The verification loop

AI-written code was treated as a draft until checked. Three layers were used:

1. **Static checks:** `tsc --noEmit`, `eslint .`, and `next build`.
2. **Automated tests:** Vitest covers the parts where subtle bugs hide — token signing and tampering, validation schemas, sharing/authorization boundaries, import parsers (including a real OOXML `.docx` ZIP built in the test fixture), rollback behavior, and the autosave hook with mocked network responses.
3. **Real browser runs:** Playwright with headless Chromium drove the running app at desktop (1440×900) and mobile (390×844) sizes. The smoke script exercised login, a fresh document, typing, toolbar formatting, autosave state, reload persistence, sharing invite/duplicate/revoke, switching to the editor and viewer accounts, direct API 403 checks as a viewer, Markdown import, unsupported file rejection, delete, rename, search, shared view, dark mode, and a missing-document URL. Screenshots were inspected visually, not just asserted on.
4. **Hosted Supabase run (candidate, manual):** created a hosted Supabase project in the Dashboard, ran both SQL migrations in the SQL Editor, configured `.env.local`, ran `npm run seed:supabase`, and confirmed email/password sign-in, the seeded workspace, editing, sharing, and imports in Supabase mode. The AI used the Supabase CLI's `init` only to generate `supabase/config.jsonc`; the local Docker stack was not used for verification.

### Issues found by verification and fixed

- **Mobile dashboard overflow (123 px):** the mobile top bar and main content were siblings inside a row flex container, so the bar reserved a left column instead of stacking above. Changed the workspace shell to `flex-col lg:flex-row`, bringing overflow to 0 px. Only visible because the browser was resized to 390 px and measured.
- **Missing document returned HTTP 200:** a route-level `loading.tsx` streamed the shell before `notFound()` ran. Calling `notFound()` from `generateMetadata` was not enough while streaming; removing that route-level loading boundary produced a genuine 404 and still renders the custom not-found page.
- **Share dialog popped while loading:** initially the "people" count and demo quick-add chips rendered before the shares query resolved, causing a visible shift and a stale chip. The count is hidden and quick-add chips wait for shares data.
- **Tiptap initial snapshot crash risk:** `useEditorState` throws if mounted with a null editor. Toolbar and word count were split into child components mounted only once `useEditor()` is ready.
- **Build warning from upload cleanup:** Turbopack traced a dynamic `path.resolve(process.cwd(), storagePath)` call into the whole project. Added the documented `turbopackIgnore` hint; the production build is now warning-free.
- **Favicon 404 noise:** replaced the missing starter asset with a custom `src/app/icon.svg` brand mark.
- **False alarms separated from real bugs:** early smoke failures (ambiguous `header` selector, overly broad "collaborator removed" text check, a status regex that did not match `"Saved· just now"`, and short fixed waits during first-route compilation) were test-script problems, not app defects. The waits were replaced with state-based assertions rather than lengthening sleeps.

## 5. Decisions the AI made and why

- **SQLite demo mode with a real server repository instead of `localStorage`.** The brief required real persistence and server authz, but gave no Supabase credentials. A repository interface keeps the same services and UI, while `node:sqlite` gives real relational data, foreign keys, and seeded accounts locally.
- **Signed demo cookie rather than a plain user-id cookie.** Even in review mode, clients should not be able to mint arbitrary user IDs by editing a cookie.
- **Service-layer authorization plus RLS, not one or the other.** The SQLite adapter has no RLS; local and server-side tests keep the service rules honest. Supabase policies and triggers are the production safety net.
- **A custom Tiptap JSON import target rather than storing raw HTML.** The editor's schema is the source of truth for rendering; mappings for Markdown and Mammoth HTML keep imported documents editable and schema-safe.
- **Explicit autosave state machine with flush hooks.** "Debounce and PATCH" hides lost edits during navigation. Tracking versions, in-flight saves, error recovery, and an explicit flush made the behavior testable.
- **No route-level loading skeleton for the editor route.** A correct 404 mattered more than an instant skeleton on a fast local route; the trade-off is documented in `ARCHITECTURE.md`.

## 6. What AI could not do here

- **Run against a live Supabase project.** No Supabase credentials, CLI login, or Docker access were available to the AI. Migrations, policies, adapter, and seed script were written and type-checked but unverified at that point. The candidate later verified them against a hosted Supabase project from the Dashboard (§4 above); that verification was manual and was not re-run by the AI.
- **Deploy to Vercel or host a walkthrough video.** No hosting or deployment credentials were available to the AI. The candidate deployed the app to Vercel with hosted Supabase at https://draftly-eta-six.vercel.app/ (the AI confirmed the live URL responds with the Supabase sign-in form and `401` for unauthenticated API calls). The AI did not produce a recorded walkthrough; `WALKTHROUGH_URL.txt` currently documents the status and a manual tour, and the candidate will record the video and update the URL.
- **Run end-to-end browser checks against Supabase mode.** The AI's Playwright smoke ran against the local SQLite demo mode only; Supabase mode was checked manually by the candidate.
- **Make product decisions without direction on taste.** Palette, typography, copy voice, and layout density were proposed by the AI within the human's constraints; they are subjective and easy to adjust via the tokens in `src/app/globals.css`.

## 7. Reproducing the workflow

If continuing this project with an AI agent:

1. Read `AGENTS.md`, `ARCHITECTURE.md`, and `SUBMISSION.md` first so constraints and known gaps are in context.
2. Start the app with `cp .env.example .env.local && npm run dev`; reset the demo database by deleting `data/draftly.db*` if seed state has drifted.
3. Run `npm run check` before and after changes; run `npm run build` before committing UI/route changes.
4. Verify UI changes in a real browser at 1440 px and 390 px, including dark mode and at least one failure state. Screenshots taken from a clean database belong in `docs/screenshots/`.
5. Update docs in the same phase as behavior changes, and commit one focused, single-line commit per feature/phase.

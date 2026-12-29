# Supabase setup

The Supabase backend path (Postgres, Auth, Storage, RLS, and the seed script) has been verified against a hosted Supabase project. Setup can be done entirely from the Supabase Dashboard — no local Docker stack is required.

## Hosted project (Dashboard)

1. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run the migrations in order:
   - `migrations/202612290001_init.sql` — tables, indexes, triggers, authorization helpers, RLS policies.
   - `migrations/202612290002_storage.sql` — private `draftly-uploads` bucket and storage policies.
   - `migrations/202612290003_document_versions.sql` — `documents.version` column (`default 1`, `>= 1`) plus the `bump_document_version` trigger used by conflict-safe autosave.

   **Upgrading an existing project:** run `202612290003_document_versions.sql` once in the SQL Editor and redeploy the app. It is idempotent (`add column if not exists`, `create or replace function`, `drop trigger if exists`). Without it, versioned saves will fail because the `version` column is missing.
3. Copy your project URL and anon key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Do not set `DRAFTLY_DEMO_MODE=true`.
4. Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` **only for seeding** (never expose it to the browser).
5. Seed the demo accounts and sample documents:

   ```bash
   npm run seed:supabase
   ```

   The script creates `parth@draftly.demo`, `alex@draftly.demo`, and `maya@draftly.demo` with the password from `DRAFTLY_DEMO_PASSWORD` (default `draftly-demo-2026`) and seeds their documents and shares. It is idempotent and skips Auth users that already exist (reset the password from **Authentication → Users** if an existing user's password differs).
6. Restart `npm run dev`. `/login` switches to the email/password form, queries run with the signed-in user's session under RLS, and imports go to the private `draftly-uploads` bucket.

`auth.users` is not writable through the SQL editor in most projects, which is why account creation lives in the seed script rather than a migration. The app's API routes use the signed-in user's session, so every query and storage call runs under RLS rather than bypassing it with a service-role key.

### How conflict-safe saves use `version`

- Every `documents` row starts at `version = 1`. The `documents_bump_version` before-update trigger always sets `new.version = old.version + 1`, so clients cannot set or reset it.
- The API's `PATCH /api/documents/:id` forwards an optional `baseVersion`; the Supabase adapter adds `.eq("version", baseVersion)` to the update. If another editor already saved, zero rows match, the service returns `409 VERSION_CONFLICT` with the current version and timestamp, and the UI offers Reload latest / Keep my version.
- Re-running `npm run seed:supabase` upserts seeded documents; the trigger bumps their version, which is harmless.

## Optional local stack (Supabase CLI)

`config.jsonc` and `.gitignore` are checked in for the Supabase CLI (v3.8.0 generates `config.jsonc` instead of `config.toml`). The local stack needs a running Docker daemon with socket access for your user and pulls the Supabase Docker images on first start:

```bash
npx supabase start          # starts local Postgres, Auth, Storage, Studio and applies migrations/
npx supabase status         # prints API URL and anon/service_role keys for .env.local
npm run seed:supabase
npx supabase stop
```

Use the values printed by `npx supabase status` (`API URL`, `anon key`, `service_role key`) in `.env.local` for local Supabase mode. This local path is optional; the hosted Dashboard flow above is the verified path.

## Notes

- Setting both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` switches the app to Supabase mode automatically. If `DRAFTLY_DEMO_MODE=true` is also set, demo mode wins; remove it for production.
- See `.env.example` at the repository root for every supported variable and safe defaults.
- Remove `SUPABASE_SERVICE_ROLE_KEY` from the runtime environment after seeding if your host supports separate build/seed environments.
- **Verification status:** migrations `001`–`002`, the Storage bucket/policies, the seed script, email/password sign-in, and RLS-backed reads/writes were verified against a hosted Supabase project on December 29, 2026 (manual check). Migration `003` and the version-guarded update were verified locally through unit tests and HTTP checks against SQLite demo mode; applying `003` on the hosted project and redeploying is a remaining manual step. There is no CI job that recreates Supabase verification automatically.

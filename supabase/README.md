# Supabase setup

1. Create a Supabase project.
2. Run the SQL files in `migrations/` in order (or `supabase db push` with the Supabase CLI):
   - `202612290001_init.sql` — tables, indexes, triggers, authorization helpers, RLS policies.
   - `202612290002_storage.sql` — private `draftly-uploads` bucket and storage policies.
3. Copy your project URL and anon key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` **only for seeding** (never expose it to the browser).
5. Seed the demo accounts and sample documents:

   ```bash
   npm run seed:supabase
   ```

   The script creates `parth@draftly.demo`, `alex@draftly.demo`, and `maya@draftly.demo` with the password from `DRAFTLY_DEMO_PASSWORD` (default `draftly-demo-2026`) and seeds their documents and shares.

`auth.users` is not writable through the SQL editor in most projects, which is why account creation lives in the seed script rather than a migration. The app's API routes use the signed-in user's session, so every query and storage call runs under RLS rather than bypassing it with a service-role key.

# API Reference

All routes live under `src/app/api/` and are centralized in `src/lib/api/routes.ts`. Every response uses one envelope:

```jsonc
// Success
{ "data": <payload> }

// Error
{ "error": { "code": "FORBIDDEN", "message": "…", "fieldErrors": { "email": ["…"] }, "details": { … } } }
```

- Routes authenticate with `requireApiUser()` (session cookie) → `401 UNAUTHENTICATED` when signed out.
- JSON bodies are parsed and validated with Zod via `parseBody` → `400 VALIDATION_ERROR` with `fieldErrors`.
- Domain errors map to HTTP statuses: `400 BAD_REQUEST`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `409 VERSION_CONFLICT` (stale save, with `details.currentVersion` and `details.updatedAt`), `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `500 INTERNAL`.
- Unknown/unexpected errors are logged through the app logger and returned as a generic 500.

## Auth

### `POST /api/auth/demo`
Demo mode only. Body: `{ "userId": string }`. Looks up the seeded profile, sets the signed `draftly_demo_session` cookie, returns `{ data: { user } }`. Returns `403` in Supabase mode, `404` for an unknown profile.

### `POST /api/auth/login`
Supabase mode only. Body: `{ "email": string, "password": string }`. Signs in with Supabase Auth and returns the profile. Returns `403` in demo mode and `401` with a generic message for bad credentials.

### `POST /api/auth/logout`
Clears the session. In Supabase mode signs out the Supabase session; in demo mode clears the demo cookie. Returns `{ data: { signedOut: true } }`.

## Documents

Every document payload (`DocumentSummary` and `DocumentDetail`) includes `version: number` — a monotonic counter that starts at `1` and increments on every successful update.

### `GET /api/documents`
Returns summaries of every document the signed-in user owns or collaborates on, newest first. Optional query params:
- `q` — case-insensitive filter over title, excerpt, owner name, owner email.
- `scope` — `all` (default), `shared` (collaborator only), or `owned`.

### `POST /api/documents`
Body: `{ "title"?: string, "content"?: TiptapDoc }`. Creates an empty document owned by the actor at `version: 1`. Missing title defaults to `Untitled document`; title max 160 characters; content envelope must be `{ type: "doc", … }` and ≤ 1.5 MB serialized. Returns `201` with the full `DocumentDetail`.

### `GET /api/documents/:id`
Returns `DocumentDetail` (summary + Tiptap content + `version`) if the actor is owner, editor, or viewer. Returns `404` for missing or inaccessible documents (does not leak existence).

### `PATCH /api/documents/:id`
Body: `{ "title"?: string, "content"?: TiptapDoc, "baseVersion"?: number }` with at least one of `title` / `content`. Owner and editors may update; viewers get `403`. Returns the updated `DocumentDetail` with the incremented `version` (and new `updatedAt`).

**Concurrency (`baseVersion`):** when `baseVersion` is supplied (positive integer), the write is optimistic — it applies only if the document is still at that version.

- Success: the document is updated, `version` becomes `baseVersion + 1`, and the updated `DocumentDetail` is returned.
- Stale: the document has already moved past `baseVersion`. Nothing is written and the server responds `409`:

  ```jsonc
  {
    "error": {
      "code": "VERSION_CONFLICT",
      "message": "This document was changed by someone else while you were editing. Reload the latest version or keep yours.",
      "details": { "currentVersion": 4, "updatedAt": "2026-12-29T12:00:00.000Z" }
    }
  }
  ```

  The editor resolves this by reloading the latest version and rebasing, or by explicitly re-sending its draft with the current `baseVersion` (the "Keep my version" action). Invalid values (non-integer, `0`, negative, string) return `400 VALIDATION_ERROR`.
- Omitting `baseVersion` keeps the unconditional write behaviour for scripts and simple API clients (still bumps `version`).

The web editor always sends `baseVersion`.

### `DELETE /api/documents/:id`
Owner only (`403` for editors/viewers). Deletes the document (cascading shares and attachment rows), removes stored original files, and returns `{ data: { deleted: true } }`.

## Sharing

All share-management endpoints require the actor to be the document owner; editors and viewers receive `403`, outsiders receive `404`.

### `GET /api/documents/:id/shares`
Returns `DocumentShare[]` including each collaborator's profile fields and permission.

### `POST /api/documents/:id/shares`
Body: `{ "email": string, "permission": "viewer" | "editor" }`. Email is trimmed, lowercased, and validated. Errors: `400` self-invite, `404` no Draftly account for that email, `409` duplicate collaborator. Returns `201` with the created `DocumentShare`.

### `DELETE /api/documents/:id/shares/:shareId`
Revokes a share if it belongs to the document; otherwise `404`. Returns `{ data: { revoked: true } }`.

## Uploads

### `POST /api/uploads`
Node runtime. Multipart form data with a `file` field. Accepts `.txt`, `.md`, or `.docx` up to 2 MB. The file is validated, converted to a Draftly document owned by the actor, and stored as an original attachment. Errors: `400` (bad form data, unsupported/empty/unreadable/no-text file), `413` (too large), `401` (signed out). Returns `201` with the created `DocumentDetail`.

## Pages (not JSON)

| Route | Behavior |
| --- | --- |
| `/` | Redirects to `/dashboard` when signed in, otherwise `/login` |
| `/login` | Demo switcher or Supabase login form; redirects signed-in users to `/dashboard` |
| `/dashboard` | Server-rendered library shell; supports `?view=all\|shared\|recent` |
| `/documents/:id` | Server-rendered editor; `notFound()` (HTTP 404) for missing/inaccessible IDs |
| Any other path | Branded not-found page |

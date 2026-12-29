# Hooks

Custom hooks live in `src/hooks/`.

## `useDocuments`

**File:** `src/hooks/use-documents.ts`

React Query wrapper for the signed-in user's accessible documents.

```ts
const { data, isLoading, isError, refetch } = useDocuments()
```

- Query key: `documentsQueryKey = ["documents"]`.
- Fetches `GET /api/documents` via `apiRequest` and forwards the React Query `AbortSignal` so stale requests cancel on unmount.
- Mutations update or invalidate this cache:
  - Create inserts the returned document at the front of the cached list and navigates to the editor.
  - Rename/delete invalidate the list.
  - Autosave invalidates the list after each confirmed save, remote sync, or conflict resolution so titles, excerpts, and ordering are fresh when returning to the dashboard.

## `useDocumentAutosave`

**File:** `src/hooks/use-document-autosave.ts`

Owns the title value, save status, optimistic-concurrency conflict state, retry, and flush behavior for the editor.

```ts
const autosave = useDocumentAutosave({
  documentId,
  initialTitle,
  initialContent,
  initialUpdatedAt,
  initialVersion,
  canEdit,
  onRemoteApplied, // optional: notify when an idle editor adopted a newer server version
})
```

### Return value

| Field | Type | Description |
| --- | --- | --- |
| `title` | `string` | Current title (raw while typing; normalized on blur/save) |
| `onTitleChange` | `(value: string) => void` | Updates title, truncates to 160 chars, schedules a save |
| `finalizeTitle` | `() => void` | Collapses whitespace and applies `Untitled document` fallback |
| `status` | `"saved" \| "unsaved" \| "saving" \| "error" \| "conflict"` | Drives `SaveStatus` and the conflict banner |
| `lastSavedAt` | `string` | ISO timestamp from the last confirmed server response (or initial load) |
| `errorMessage` | `string \| null` | Human-readable failure message shown in the retry alert |
| `conflict` | `{ serverVersion: number; serverUpdatedAt: string } \| null` | Set when the server has a newer version and local edits are pending |
| `conflictError` | `string \| null` | Error from a failed "Reload latest" / "Keep my version" attempt |
| `resolving` | `"reload" \| "keep" \| null` | Which resolution action is in flight |
| `externalContent` | `{ content: JSONContent; revision: number } \| null` | Server content to apply to Tiptap after an idle sync or reload (`setContent(..., { emitUpdate: false })`) |
| `markContentDirty` | `(content: JSONContent) => void` | Called by Tiptap `onUpdate` |
| `retry` | `() => void` | Clears any timer and retries the pending snapshot immediately |
| `flush` | `(options?: { keepalive?: boolean }) => Promise<boolean>` | Cancels the debounce timer, awaits in-flight saves, loops pending snapshots up to 5 attempts; returns `false` on failure or while a conflict is unresolved |
| `reloadLatest` | `() => Promise<boolean>` | Discards local edits, loads the latest server version, applies it to title + editor, resolves the conflict |
| `keepMyVersion` | `() => Promise<boolean>` | Fetches the current server version, then PATCHes the local draft with that `baseVersion` (explicit overwrite) |

Also exports `normalizeTitle(value)` and the `SaveStatus`, `DocumentConflict`, `ConflictResolution`, and `ExternalDocumentContent` types.

### Behavior

- **Debounce:** edits schedule a save after `AUTOSAVE_DELAY_MS` (900 ms).
- **Edit tracking:** `editVersionRef` increments on every edit. A response only clears the pending snapshot and reports `saved` if no newer edit arrived while the request was in flight; otherwise status returns to `unsaved` and schedules a follow-up save.
- **Optimistic concurrency:** every save sends `{ title, content, baseVersion }` where `baseVersion` is the document version the editor last loaded or confirmed. A successful response advances the base version to the returned `version`.
- **Conflict (409 `VERSION_CONFLICT`):** status becomes `conflict`, `conflict` records `serverVersion` + `serverUpdatedAt`, and the pending draft is kept untouched. Further typing keeps updating the draft but never autosaves, `flush()` returns `false`, and the editor offers two explicit actions:
  - `reloadLatest()` — GETs the document and replaces local title/content with the server snapshot.
  - `keepMyVersion()` — GETs the latest version, then PATCHes the draft with that `baseVersion`; if another save lands first it stays in `conflict` with the new version.
- **Live notice:** every `LIVE_SYNC_INTERVAL_MS` (5 s), on window focus, and when the tab becomes visible, the hook GETs the document (skipped while hidden, saving, resolving, or already in conflict). If the server `version` is newer:
  - with no pending edits and status `saved`, the newer snapshot is applied silently (`externalContent` revision bumps, title updates, `onRemoteApplied` fires) and the next save rebases on the new version;
  - with pending local edits, the conflict state is raised instead of overwriting anything.
- **Failure:** pending snapshot and title are kept; status becomes `error` with `errorMessage`; `retry()` sends it again. `flush()` returns `false` on failure so navigation can be blocked.
- **Unload protection:** `beforeunload` prompts while pending or saving; `pagehide` and `visibilitychange` (hidden) call `flush({ keepalive: true })`. Keepalive is only used when the JSON payload is under 60,000 characters (browser limit is ~64 KB).
- **Unmount:** clears the timer and performs a best-effort keepalive flush if edits are pending.
- **Read-only:** when `canEdit` is false, all mutators, polling, and `flush` are no-ops that never call the API.

Covered by `tests/autosave.test.tsx` (including stale-save conflict, reload, overwrite, and idle/conflicted live-sync cases).

## Third-party hooks used

- `useEditor`, `useEditorState` (`@tiptap/react`) in `document-editor.tsx` and `editor-toolbar.tsx`. Toolbar/word count are rendered in child components only after the editor instance exists.
- `useQuery`, `useMutation`, `useQueryClient` (`@tanstack/react-query`) for server data and cache invalidation.
- `useForm` + `zodResolver` (`react-hook-form`) in share, rename, and Supabase login forms.
- `useTheme` (`next-themes`) in the theme toggle.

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
  - Autosave invalidates the list after each confirmed save so titles, excerpts, and ordering are fresh when returning to the dashboard.

## `useDocumentAutosave`

**File:** `src/hooks/use-document-autosave.ts`

Owns the title value, save status, retry, and flush behavior for the editor.

```ts
const autosave = useDocumentAutosave({
  documentId,
  initialTitle,
  initialContent,
  initialUpdatedAt,
  canEdit,
})
```

### Return value

| Field | Type | Description |
| --- | --- | --- |
| `title` | `string` | Current title (raw while typing; normalized on blur/save) |
| `onTitleChange` | `(value: string) => void` | Updates title, truncates to 160 chars, schedules a save |
| `finalizeTitle` | `() => void` | Collapses whitespace and applies `Untitled document` fallback |
| `status` | `"saved" \| "unsaved" \| "saving" \| "error"` | Drives `SaveStatus` |
| `lastSavedAt` | `string` | ISO timestamp from the last confirmed server response (or initial load) |
| `errorMessage` | `string \| null` | Human-readable failure message shown in the retry alert |
| `markContentDirty` | `(content: JSONContent) => void` | Called by Tiptap `onUpdate` |
| `retry` | `() => void` | Clears any timer and retries the pending snapshot immediately |
| `flush` | `(options?: { keepalive?: boolean }) => Promise<boolean>` | Cancels the debounce timer, awaits in-flight saves, loops pending snapshots up to 5 attempts; returns whether everything is saved |

Also exports `normalizeTitle(value)` and the `SaveStatus` type.

### Behavior

- **Debounce:** edits schedule a save after `AUTOSAVE_DELAY_MS` (900 ms).
- **Version tracking:** `versionRef` increments on every edit. A response only clears the pending snapshot and reports `saved` if no newer edit arrived while the request was in flight; otherwise status returns to `unsaved` and schedules a follow-up save.
- **Failure:** pending snapshot and title are kept; status becomes `error` with `errorMessage`; `retry()` sends it again. `flush()` returns `false` on failure so navigation can be blocked.
- **Unload protection:** `beforeunload` prompts while pending or saving; `pagehide` and `visibilitychange` (hidden) call `flush({ keepalive: true })`. Keepalive is only used when the JSON payload is under 60,000 characters (browser limit is ~64 KB).
- **Unmount:** clears the timer and performs a best-effort keepalive flush if edits are pending.
- **Read-only:** when `canEdit` is false, all mutators and `flush` are no-ops that never call the API.

Covered by `tests/autosave.test.tsx`.

## Third-party hooks used

- `useEditor`, `useEditorState` (`@tiptap/react`) in `document-editor.tsx` and `editor-toolbar.tsx`. Toolbar/word count are rendered in child components only after the editor instance exists.
- `useQuery`, `useMutation`, `useQueryClient` (`@tanstack/react-query`) for server data and cache invalidation.
- `useForm` + `zodResolver` (`react-hook-form`) in share, rename, and Supabase login forms.
- `useTheme` (`next-themes`) in the theme toggle.

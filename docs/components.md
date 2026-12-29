# Components

Application components live under `src/components/` grouped by responsibility. Generic primitives generated from shadcn/ui live in `src/components/ui/` and are built on Radix.

## Auth — `src/components/auth/`

| Component | File | Responsibility |
| --- | --- | --- |
| `DemoLogin` | `demo-login.tsx` | Passwordless seeded-account list with role hints, "Start here" badge on Parth, loading/error toast handling |
| `LoginStage` | `login-stage.tsx` | Editorial dark stage panel on desktop (hidden on small screens) |
| `SupabaseLoginForm` | `supabase-login-form.tsx` | Email/password form with Zod validation, inline errors, toast on invalid, server error display |

## Dashboard — `src/components/dashboard/`

| Component | File | Responsibility |
| --- | --- | --- |
| `DashboardWorkspace` | `dashboard-workspace.tsx` | Page-level orchestration: documents query, create mutation, open dialog state, responsive shell |
| `DashboardMain` | `dashboard-main.tsx` | Search, greeting, counts, spotlight, list/error/skeleton/empty selection, footer |
| `DocumentList` / `DocumentListSkeleton` | `document-list.tsx` | Document rows, row action menu (open/rename/delete), empty and filtered-empty states |
| `Spotlight` | `spotlight.tsx` | "Pick up where you left off" card with Continue writing link and decorative page preview |
| `SearchBox` | `search-box.tsx` | Controlled search input with `/` shortcut, clear button, and shortcut hint |
| `RenameDocumentDialog` | `rename-document-dialog.tsx` | Self-contained rename form (Zod + RHF), PATCH, cache invalidation, errors |
| `DeleteDocumentDialog` | `delete-document-dialog.tsx` | Owner-only destructive confirmation, DELETE, cache invalidation |
| `PermissionBadge` | `permission-badge.tsx` | Owner / Can edit / Can view pill |
| `DocumentGlyph` | `document-glyph.tsx` | Letter-based document tile with owner/shared accent dot |

## Editor — `src/components/editor/`

| Component | File | Responsibility |
| --- | --- | --- |
| `DocumentWorkspace` | `document-workspace.tsx` | Wires autosave to header/editor/share dialog and renders `ConflictBanner`; toasts on remote sync/resolution; back navigation flushes first and blocks leaving on save failure or unresolved conflict |
| `DocumentEditor` | `document-editor.tsx` | Metadata header, title textarea or static viewer title, view-only notice, editor surface, word count; applies `externalContent` revisions to Tiptap without emitting updates |
| `EditorHeader` | `editor-header.tsx` | Sticky top bar: back, logo, save status, Share (owners), theme toggle, account menu |
| `EditorToolbar` | `editor-toolbar.tsx` | Role `toolbar` with formatting buttons and block style select; requires a non-null editor instance |
| `SaveStatus` | `save-status.tsx` | `role="status"` saved/saving/unsaved/"Needs review" indicators and `role="alert"` error with Retry button |
| `ConflictBanner` | `conflict-banner.tsx` | Fixed bottom `role="alert"` banner shown when the server moved ahead of the editor: explains the conflict and offers Reload latest / Keep my version with per-action loading and error display |

`EditorSurface` and `WordCount` are internal components in `document-editor.tsx`; `EditorSurface` owns the Tiptap `useEditor` instance and only mounts `EditorToolbar`/`WordCount` once it is ready.

## Sharing — `src/components/sharing/`

| Component | File | Responsibility |
| --- | --- | --- |
| `ShareDialog` | `share-dialog.tsx` | Owner dialog: invite form (RHF + Zod), permission select, demo quick-add chips, error alert, shares query, collaborator list, opens revoke confirmation |
| `CollaboratorList` | `collaborator-list.tsx` | Owner row + collaborator rows with permission badge and revoke button; loading skeleton and retry error states |
| `RevokeShareDialog` | `revoke-share-dialog.tsx` | Nested alert dialog; DELETE share, invalidates shares query, success/error toast, closes on success |

## Imports — `src/components/imports/`

| Component | File | Responsibility |
| --- | --- | --- |
| `UploadDialog` | `upload-dialog.tsx` | State machine (idle/uploading/error/success), client validation, XHR progress, cancel, retry, success redirect to editor |
| `UploadDropzone` | `upload-dropzone.tsx` | Drag-over/drop and click-to-browse area with accepted types/size hint and keyboard support |

## Layout — `src/components/layout/`

| Component | File | Responsibility |
| --- | --- | --- |
| `AppSidebar` | `app-sidebar.tsx` | Desktop sidebar + mobile top bar and Sheet navigation; New document, views/counts, Upload, demo notice, user menu, theme toggle |
| `Logo` / `LogoMark` | `logo.tsx` | Custom Draftly "D" mark and wordmark, optional link |
| `UserMenu` | `user-menu.tsx` | Account dropdown with demo account switching, sign out, and role description |
| `UserAvatar` | `user-avatar.tsx` | Initials avatar in brand-soft tone |
| `ThemeToggle` | `theme-toggle.tsx` | Light/dark switch using `next-themes` |

## App-level components

| Component | File | Responsibility |
| --- | --- | --- |
| `Providers` | `src/components/providers.tsx` | React Query client, theme provider, and Sonner toaster |
| `GlobalError` | `src/app/error.tsx` | Client error boundary with retry |
| `NotFound` | `src/app/not-found.tsx` | Branded 404 page |

## UI primitives — `src/components/ui/`

shadcn/ui components using the `radix-vega` style: `alert`, `alert-dialog`, `avatar`, `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `empty`, `field`, `input`, `input-group`, `label`, `progress`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `textarea`, `toggle`, `toggle-group`, `tooltip`.

Design tokens and utility classes (`.paper-wash`, `.scrollbar-subtle`, `.eyebrow`, `.tiptap` writing styles) live in `src/app/globals.css`.

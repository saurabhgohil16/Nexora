# NEXORA — Workspace Persistence Fix

## 1. Root Cause

On every browser refresh, `WorkspaceProvider` had an initialization race condition with `AuthProvider`:

1. `WorkspaceProvider` initialized `activeId` from `localStorage.getItem("nexora_active_workspace_id")` correctly.
2. While `AuthProvider` was still fetching `/api/v1/auth/me` (`isLoading = true`, `isAuthenticated = false`), `WorkspaceProvider`'s `useEffect` saw `!isAuthenticated` and immediately called `setActiveId(null)`.
3. After authentication succeeded and `GET /api/v1/workspaces` resolved, `activeId` was already `null`. The fallback branch ran and overwrote `localStorage` with `user.preferences.default_workspace_id` or `workspaces[0].id`.
4. Additionally, `activeWorkspace` fell back to `workspaces[0]` before validation completed, causing child routes to briefly mount and fire API requests with the wrong workspace ID.
5. `queryKey: ["workspaces"]` was not scoped by `user.id`, and `queryClient.clear()` was not invoked on logout, session expiry, or account switch.

## 2. Files Modified

- `frontend/src/context/WorkspaceContext.tsx`
- `frontend/src/context/AuthContext.tsx`
- `frontend/src/layouts/AuthenticatedLayout.tsx`
- `docs/NEXORA_WORKSPACE_PERSISTENCE_FIX.md`

## 3. Restoration Sequence & Storage Strategy

1. `AuthProvider` restores the session via `/api/v1/auth/me`.
2. While `authLoading === true`, `WorkspaceProvider` **does not** reset `activeId` or mutate `localStorage`.
3. Only after auth succeeds does `WorkspaceProvider` fetch `["workspaces", user.id]`.
4. It reads the stored workspace ID (`nexora_active_workspace_id`) and validates it against the fetched list of authorized workspaces:
   - **Valid:** keeps `activeId`, syncs `localStorage`, and marks the provider resolved for `user.id`.
   - **Missing / revoked:** selects `user.preferences.default_workspace_id` (if valid) else `workspaces[0].id`, persists the new ID, and displays a dismissible `workspaceNotice` banner explaining the fallback.
5. Only the opaque workspace ID string is persisted in `localStorage` (no sensitive workspace payloads).
6. `AuthenticatedLayout` renders a loading gate (`GlobalLoader`) until `workspaceLoading === false`, preventing any child route from firing requests with an unvalidated or wrong workspace ID.

## 4. Route Preservation

- `ProtectedRoute` and `AuthenticatedLayout` never redirect on refresh; the current route and dynamic params (e.g., `/app/datasets`, `/app/datasets/:datasetId`, `/app/cleaning`, `/app/eda`, `/app/pipelines`, `/app/reports`) remain intact.
- When `switchWorkspace` is called intentionally, it validates membership in `workspaces`, updates state and `localStorage`, clears any notice, and invalidates workspace-scoped queries.

## 5. Security & Data Isolation

- Stored workspace IDs are **never** trusted without matching the authenticated backend `/api/v1/workspaces` response.
- All workspace queries are scoped by `user.id` (`["workspaces", user?.id]`).
- `queryClient.clear()` and `localStorage.removeItem("nexora_active_workspace_id")` execute on explicit logout, session expiry, registration, and account switching.

## 6. Verification

- TypeScript check & production build (`npm run typecheck && npm run build`) executed after applying the fix.
- Manual end-to-end verification recommended across multi-workspace accounts: select Workspace B → refresh on `/app`, `/app/datasets`, `/app/datasets/:id`, `/app/eda` → verify Workspace B stays active with no flash of Workspace A.

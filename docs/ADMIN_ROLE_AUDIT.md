# NEXORA Admin Role Architecture & Privilege Leakage Audit

**Date:** 2026-12-22

## 1. Existing Role Architecture

- **Global System Role (`users.system_role`)**: `USER` (default) | `ADMIN` | `SUPER_ADMIN`.
- **Workspace Membership Role (`workspace_memberships.role`)**: `viewer` | `editor` | `admin` | `owner`.

## 2. Existing Permission Mapping (Before Fix)

| Endpoint Group | Previous Guard | Effective Access |
| --- | --- | --- |
| `/api/v1/admin/overview` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (global data!) |
| `/api/v1/admin/users` & `PATCH /status` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (global users!) |
| `/api/v1/admin/workspaces` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (all tenants!) |
| `/api/v1/admin/datasets` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (all tenants!) |
| `/api/v1/admin/system/health` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (global infra!) |
| `/api/v1/admin/audit-logs` | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (global logs!) |
| `/api/v1/admin/config` (read) | `require_admin` | Both `ADMIN` and `SUPER_ADMIN` (global config!) |
| `/api/v1/admin/users/{id}/role` | `require_super_admin` | `SUPER_ADMIN` only |
| `/api/v1/admin/config/{key}` (write) | `require_super_admin` | `SUPER_ADMIN` only |

## 3. Root Cause of Privilege Leakage

1. **Over-broad Guard**: `require_admin` allowed both `ADMIN` and `SUPER_ADMIN` onto every global platform read endpoint and onto global user suspension (`PATCH /api/v1/admin/users/{id}/status`).
2. **Single Shared Console**: Both `ADMIN` and `SUPER_ADMIN` were routed to the same `/admin` UI backed by the global `/api/v1/admin/*` endpoints.
3. **Missing Workspace-Scoped Admin Layer**: No `/api/v1/workspace-admin/*` router or `workspace_invitations` table existed to scope `ADMIN` actions strictly to assigned workspaces.

## 4. Target Architecture (After Fix)

- **`/api/v1/admin/*` (Global Platform Admin)**: Strictly guarded by **`require_super_admin`** — `ADMIN` and `USER` both receive `403 Forbidden`.
- **`/api/v1/workspace-admin/*` (Workspace Admin)**: Strictly guarded by membership-level authorization (`WorkspaceMembership.role IN (admin, owner)` or `workspace.owner_id == user.id`). An `ADMIN` in Workspace A cannot read or mutate Workspace B.
- **Dedicated Frontend Routes**:
  - `/admin` → Workspace Admin Dashboard (`WorkspaceAdminLayout` + `WorkspaceAdminPage`) with TanStack Query cache invalidation & live polling.
  - `/super-admin` → Global Super Admin Console (`AdminLayout` + `AdminDashboardPage`), strictly `SUPER_ADMIN` only.
  - `/super-admin/login` (and `/admin/login` alias) → Administrator login redirecting by verified `system_role`.

## 5. Required Database Changes (Safe & Non-Destructive)

- New table `workspace_invitations` (`WorkspaceInvitation`) storing hashed single-use invite tokens, role, expiration, and status.
- No existing users, workspaces, datasets, or memberships are deleted or altered.

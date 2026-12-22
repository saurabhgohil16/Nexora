# NEXORA Admin Panel & Super Admin System

This document describes the architecture, secure bootstrap setup, routes, API endpoints, RBAC controls, and verification results for the NEXORA Admin Panel.

## 1. Architecture Overview

The Admin Panel is isolated from the normal user Control Room (`/app/*`) at both the frontend and backend layers:

- **Frontend Routes**:
  - `/admin/login` — Dedicated administrator sign-in page (`AdminLoginPage.tsx`).
  - `/admin/*` — Dedicated enterprise admin shell (`AdminLayout.tsx` + `AdminDashboardPage.tsx`).
  - Uses separate token storage keys (`nexora_admin_access_token`, `nexora_admin_profile`) in `adminService.ts`.
- **Backend API Prefix**: `/api/v1/admin/*` (`backend/app/api/v1/endpoints/admin.py`).
- **Database Models**:
  - `users.system_role`: `USER` (default) | `ADMIN` | `SUPER_ADMIN` (indexed).
  - `admin_audit_logs` (`AdminAuditLog`): immutable audit trail of admin logins, failures, denials, user status/role changes, and platform configuration updates.
  - `platform_configs` (`PlatformConfig`): JSON-backed platform configuration store editable only by `SUPER_ADMIN`.

## 2. Secure Super Admin Initialization

No credentials are hardcoded in source code or exposed to the frontend. On backend startup, `bootstrap_super_admin(db)` reads:

```env
NEXORA_ADMIN_EMAIL=your-admin@yourdomain.com
NEXORA_ADMIN_INITIAL_PASSWORD=use-a-strong-random-password-min-8-chars
NEXORA_ADMIN_NAME=NEXORA Super Admin
```

### Bootstrap Guarantees
1. **Fail-safe skip**: If either variable is unset or the password is fewer than 8 characters, bootstrap skips cleanly with a warning log and never creates a default-password account.
2. **Idempotent**: Re-running startup never creates duplicate admin accounts and never resets an existing admin's password.
3. **Zero secret leakage**: Passwords are hashed immediately with `bcrypt` (`hash_password`) and are never printed in logs or returned by APIs.
4. **Audited**: Initial creation and role enforcement are recorded in `admin_audit_logs`.

## 3. Role-Based Access Control (RBAC)

| Role | Access |
| --- | --- |
| `USER` | Denied `/admin/login` (`403`) and all `/api/v1/admin/*` endpoints. |
| `ADMIN` | Read platform overview, users, workspaces, metadata-only datasets, system health, audit logs, and config; suspend/reactivate non-`SUPER_ADMIN` users. |
| `SUPER_ADMIN` | Full `ADMIN` permissions plus promoting/demoting `USER` ↔ `ADMIN` and writing `platform_configs`. Protected from self-suspension and modification. |

## 4. API Endpoints

| Method | Endpoint | Guard | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/login` | Public (rate-limited 10/5m per IP) | Verify credentials + admin role, issue JWT, log audit event |
| `POST` | `/api/v1/admin/logout` | `require_admin` | Revoke active refresh tokens, log audit event |
| `GET` | `/api/v1/admin/me` | `require_admin` | Return current admin profile |
| `GET` | `/api/v1/admin/overview` | `require_admin` | Real DB counts, service health, recent audit events |
| `GET` | `/api/v1/admin/users` | `require_admin` | Search, filter, paginate registered accounts |
| `PATCH` | `/api/v1/admin/users/{id}/status` | `require_admin` | Suspend/reactivate user (revokes sessions on suspend) |
| `PATCH` | `/api/v1/admin/users/{id}/role` | `require_super_admin` | Change role between `USER` and `ADMIN` |
| `GET` | `/api/v1/admin/workspaces` | `require_admin` | Workspace inventory with owner email & counts |
| `GET` | `/api/v1/admin/datasets` | `require_admin` | Metadata-only dataset inventory (no private row contents) |
| `GET` | `/api/v1/admin/system/health` | `require_admin` | Live FastAPI, PostgreSQL, Redis, Storage & failed jobs |
| `GET` | `/api/v1/admin/audit-logs` | `require_admin` | Paginated, filterable admin audit log |
| `GET` | `/api/v1/admin/config` | `require_admin` | List platform configuration entries |
| `PATCH` | `/api/v1/admin/config/{key}` | `require_super_admin` | Create or update a platform config entry |

## 5. Verification

- **Frontend production build**: `npm run build` (`tsc -b && vite build`) — passed with 0 errors.
- **Backend pytest suite**: `python -m pytest tests/test_admin.py -v` — verifies safe missing-credential skip, idempotent bootstrap preserving existing password, unauthorized rejection (`401`), wrong-password rejection (`401`), normal user denial (`403`), Super Admin login, user suspend + self-protection, role change, config update, and audit log persistence.

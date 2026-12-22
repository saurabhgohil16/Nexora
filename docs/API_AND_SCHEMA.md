# NEXORA — API Reference & Database Schema

## 1. API Endpoints (`/api/v1`)

| Domain | Prefix / Endpoints | Auth & RBAC |
| :--- | :--- | :--- |
| **Health** | `GET /api/v1/health` | Public (checks PostgreSQL & Redis) |
| **Auth** | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`; `GET/PATCH /auth/me`; `POST /auth/change-password` | Public auth routes + Bearer JWT for `/me` & `/change-password` |
| **Workspaces** | `GET/POST /workspaces`, `GET/PATCH /workspaces/{ws_id}`, `GET/POST/PATCH/DELETE /workspaces/{ws_id}/members` | Bearer JWT + `viewer` (read), `admin`/`owner` (write) |
| **Datasets** | `POST /workspaces/{ws_id}/datasets/upload`, `GET /datasets`, `GET /datasets/{id}`, `/preview`, `/metadata`, `/download`, `PATCH /datasets/{id}`, `POST /datasets/{id}/versions`, `DELETE /datasets/{id}` | Bearer JWT + `viewer` (read/download), `editor`+ (write/delete) |
| **Cleaning & Quality** | `POST .../cleaning/preview`, `POST .../cleaning/apply`, `GET .../cleaning/history`, `POST .../versions/{ver}/restore`, `GET .../quality`, `POST .../quality/assess` | Bearer JWT + `viewer` (preview/history/read), `editor`+ (apply/restore/assess) |
| **EDA & Visualizations** | `GET .../datasets/{id}/eda`, `POST .../visualizations/preview`, `GET/POST/PATCH/DELETE .../visualizations`, `GET .../visualizations/{id}/data` | Bearer JWT + `viewer` (read/preview), `editor`+ (save/edit/delete) |
| **Pipelines** | `GET/POST/PATCH/DELETE .../pipelines`, `POST .../validate`, `POST .../execute`, `GET .../executions`, `GET .../executions/{id}`, `POST .../executions/{id}/retry` | Bearer JWT + `viewer` (read), `editor`+ (create/execute/retry) |
| **Predictive ML** | `GET .../ml/models`, `POST .../ml/models/train`, `GET .../ml/models/{id}`, `POST .../ml/models/{id}/predict`, `DELETE .../ml/models/{id}` | Bearer JWT + `viewer` (read/predict), `editor`+ (train/delete) |
| **BI & Reports** | `GET .../dashboard?days=30`, `GET .../reports`, `POST .../reports/export` | Bearer JWT + `viewer`+ |

Interactive OpenAPI / Swagger UI is served at `/docs`.

---

## 2. Database Schema Overview

- **`users`**: `id` (UUID PK), `email` (unique, indexed), `full_name`, `hashed_password` (bcrypt), `job_title`, `is_active`, timestamps.
- **`refresh_tokens`**: `id`, `user_id` (FK), `token_hash` (SHA-256, unique), `family_id` (indexed), `expires_at`, `revoked_at`, `replaced_by_id`.
- **`password_reset_tokens`**: `id`, `user_id` (FK), `token_hash` (SHA-256, unique), `expires_at`, `used_at`.
- **`workspaces`** & **`workspace_memberships`**: Multi-tenant isolation with unique `(workspace_id, user_id)` and `WorkspaceRole` (`owner`, `admin`, `editor`, `viewer`).
- **`datasets`** & **`dataset_versions`**: Workspace-scoped dataset metadata, storage path, format, row/column counts, status, schema JSON, profiling summary, and immutable version snapshots.
- **`transformation_operations`** & **`data_quality_reports`**: Cleaning operation audit log and 5-dimension quality reports.
- **`saved_visualizations`**: Persisted Recharts configurations linked to workspace & dataset.
- **`pipeline_workflows`** & **`pipeline_executions`**: `@xyflow/react` DAG definitions, topological execution plans, per-node statuses, logs, and generated output dataset IDs.
- **`ml_models`**: Trained Scikit-learn model metadata, hyperparameters, evaluation metrics, feature schema, and HMAC-SHA256 signed artifact path.
- **`workspace_activities`** & **`generated_reports`**: Workspace activity audit feed and exported report history.

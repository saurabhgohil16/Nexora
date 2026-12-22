# NEXORA — System Architecture

## 1. High-Level Overview

NEXORA follows a decoupled, containerized client-server architecture with asynchronous task execution for compute-heavy analytics and ML workloads:

```text
+-------------------+       HTTP /api/v1        +-----------------------+
|  React + Vite UI  | ------------------------> |   FastAPI Backend     |
|  (Port 5173)      |                           |   (Port 8000)         |
+-------------------+                           +-----------+-----------+
                                                            |
                       +------------------------------------+------------------------------------+
                       |                                    |                                    |
                       v                                    v                                    v
           +-----------------------+            +-----------------------+            +-----------------------+
           |   PostgreSQL 16       |            |       Redis 7         |            |    Celery Worker      |
           |   (Primary Store)     |            |  (Cache & Broker)     | <--------- |  (Analytics / ML)     |
           +-----------------------+            +-----------------------+            +-----------------------+
```

## 2. Backend Architecture (`backend/app/`)

The backend uses a clean layered architecture to separate HTTP transport, domain logic, persistence, and compute:

| Layer / Folder | Responsibility |
| :--- | :--- |
| `api/v1/` | Versioned FastAPI routers and HTTP endpoint handlers (`/api/v1/...`) |
| `core/` | Configuration (`Pydantic Settings`), SQLAlchemy engine/sessions, Redis client, centralized logging & request ID middleware |
| `models/` | SQLAlchemy 2.0 ORM models and reusable mixins (`TimestampMixin`, `UUIDPrimaryKeyMixin`) |
| `schemas/` | Pydantic v2 request/response validation schemas |
| `services/` | Business logic orchestration independent of HTTP |
| `repositories/` | Data-access layer (`BaseRepository`) encapsulating SQLAlchemy queries |
| `analytics/` | Pandas & NumPy data profiling, aggregation, and transformation pipelines |
| `ml/` | Scikit-learn training, evaluation, and inference pipelines |
| `tasks/` | Celery application (`celery_app.py`) and asynchronous background jobs |
| `utils/` | Shared helpers |
| `tests/` | Pytest unit and integration tests |

## 3. Frontend Architecture (`frontend/src/`)

| Folder | Responsibility |
| :--- | :--- |
| `components/` | Reusable UI primitives (`ui/Button`, `ui/Card`, `ui/Badge`) aligned with `DESIGN_SYSTEM.md` |
| `layouts/` | Application shells (top navigation, collapsible workspace sidebar) |
| `pages/` | Route-level views |
| `features/` | Domain-specific feature modules (dashboards, pipelines, datasets) |
| `hooks/` | Custom React & TanStack Query hooks |
| `services/` | Axios HTTP client (`api.ts`) and typed API service modules |
| `context/` | Global React UI state (`AppContext`) |
| `routes/` | React Router route definitions |
| `types/` | Shared TypeScript interfaces |
| `utils/` | Utility helpers (`cn.ts`) |

## 4. API Versioning & Health Contract

- All API endpoints are mounted under `/api/v1`.
- `GET /api/v1/health` verifies live connectivity to **PostgreSQL** (`SELECT 1`) and **Redis** (`PING`), returning `200 OK` when all dependencies are up or `503 Service Unavailable` with per-dependency diagnostics when degraded.

# NEXORA — Production Deployment Guide

## 1. Pre-Deployment Checklist

1. Generate a strong `JWT_SECRET_KEY` (at least 32 random bytes):
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
2. Set `ENVIRONMENT=production`, `DEBUG=false`, and explicit `CORS_ORIGINS` (e.g., `https://app.nexora.example.com`) in `.env`.
   - Note: `app/main.py` refuses to start in `production` if `JWT_SECRET_KEY` still contains the default placeholder.
3. Configure strong `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`.

## 2. Production Stack (`docker-compose.prod.yml`)

`docker-compose.prod.yml` runs:
- **`postgres`** (`postgres:16-alpine`) with persistent volume `nexora_prod_pgdata`
- **`redis`** (`redis:7-alpine`) with persistent volume `nexora_prod_redisdata`
- **`backend`** (4 Uvicorn workers, runs `alembic upgrade head` on startup, mounts `nexora_prod_storage`)
- **`celery_worker`** (2 concurrent workers for dataset profiling, quality, pipelines, and ML training)
- **`frontend`** (Multi-stage Vite production build served by Nginx with gzip and `/api/` reverse proxy on port `80`)

Launch command:
```bash
docker-compose -f docker-compose.prod.yml up -d --build
```

## 3. Database Migrations

To generate a new migration when models change:
```bash
cd backend
alembic revision --autogenerate -m "describe_change"
alembic upgrade head
```

## 4. Storage Architecture

- `backend/app/utils/file_storage.py` defines `StorageBackend` and `LocalStorageBackend`, controlled by `STORAGE_BACKEND` and `DATASET_STORAGE_DIR` / `ML_MODEL_STORAGE_DIR`.
- In production Compose, `/data/storage` is backed by the persistent Docker volume `nexora_prod_storage` shared between `backend` and `celery_worker`.
- To migrate to S3/GCS, implement `StorageBackend` in `file_storage.py` and switch `get_storage_backend()`.

## 5. Known Limitations

1. **Docker Daemon Required for Full Stack:** Running PostgreSQL, Redis, and Celery workers requires Docker Desktop (or local PostgreSQL 16 + Redis 7 services).
2. **S3 Storage:** `LocalStorageBackend` is implemented; S3/GCS adapters are structured via `StorageBackend` Protocol for future cloud object storage.
3. **Frontend `zod` Advisory:** `npm audit --omit=dev` reports 1 high advisory on `zod < 4.6.6` (`GHSA-mrhx-c7xc-m3w5`); upgrading to `zod@4.x` requires updating `@hookform/resolvers` to v4+.
4. **SMTP Email:** Password reset dispatches via SMTP when `SMTP_HOST` is configured; without SMTP, dev mode queues silently without logging raw tokens.

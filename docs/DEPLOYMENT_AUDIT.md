# NEXORA Free-Tier Deployment Audit

**Date:** 2026-12-22
**Target Stack:** Vercel (Frontend) + Render (Backend) + Existing PostgreSQL + External Redis + Persistent Object Storage
**Branch:** `main`
**Status:** Read-only audit complete (nothing deployed, no DB or code modified).

---

## 1. Exact Vercel Configuration (Frontend)

Verified from [frontend/package.json](file:///d:/Coding/Nexora/frontend/package.json) and [frontend/vite.config.ts](file:///d:/Coding/Nexora/frontend/vite.config.ts):

| Setting | Value |
| --- | --- |
| Framework Preset | `Vite` |
| Root Directory | `frontend` |
| Install Command | `npm install` |
| Build Command | `npm run build` (`tsc -b && vite build`) |
| Output Directory | `dist` |
| Node Version | `20.x` or `22.x` |

### Required Frontend Environment Variables (names only)
- `VITE_API_BASE_URL` — set to `https://<your-render-service>.onrender.com/api/v1` (currently falls back to `/api/v1` in `frontend/src/services/api.ts:3` and `frontend/src/services/adminService.ts:3`).
- `VITE_PROXY_TARGET` — local Vite dev proxy only (`http://localhost:8000` in `frontend/vite.config.ts:17`); **not needed on Vercel**.

### Required Blocker Fix for Vercel
- **Missing `frontend/vercel.json`:** Add an SPA rewrite rule so direct reloads on `/app`, `/admin`, `/super-admin`, `/reset-password?token=...`, `/privacy`, and `/terms` do not return `404`.
  ```json
  {
    "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
  }
  ```

---

## 2. Exact Render Configuration (Backend)

Verified from [backend/Dockerfile](file:///d:/Coding/Nexora/backend/Dockerfile) and [backend/app/main.py](file:///d:/Coding/Nexora/backend/app/main.py):

| Setting | Value |
| --- | --- |
| Service Type | Web Service |
| Root Directory | `backend` |
| Runtime | `Python 3` (or `Docker` using `backend/Dockerfile`) |
| Build Command (Native Python) | `pip install --upgrade pip && pip install -r requirements.txt` |
| Start Command (Native Python) | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Start Command (Docker) | `Dockerfile` currently uses `--port 8000`; update to bind `$PORT` for Render compatibility. |
| Health Check Path | `/api/v1/health` (returns `200` when DB + Redis are healthy, `503` otherwise — see `backend/app/api/v1/endpoints/health.py`). |

> **Important:** In `backend/app/main.py`, `/docs`, `/redoc`, and `/openapi.json` are automatically disabled when `ENVIRONMENT=production`, and startup fails fast if `JWT_SECRET_KEY` still contains `"change-me"` or `POSTGRES_PASSWORD` equals `"nexora_dev_password"`.

---

## 3. Required Production Environment Variables (Names Only)

Never commit `.env` files or paste secret values into code.

### Application & Security
- `APP_NAME`
- `ENVIRONMENT` (`production`)
- `DEBUG` (`false`)
- `LOG_LEVEL` (`INFO`)
- `API_V1_PREFIX` (`/api/v1`)
- `JWT_SECRET_KEY` (strong random 32+ byte secret)
- `JWT_ALGORITHM` (`HS256`)
- `ACCESS_TOKEN_EXPIRE_MINUTES` (`15`)
- `REFRESH_TOKEN_EXPIRE_DAYS` (`7`)
- `PASSWORD_RESET_TOKEN_EXPIRE_MINUTES` (`30`)
- `CORS_ORIGINS` (exact comma-separated origins, e.g. `https://<your-app>.vercel.app`)
- `FRONTEND_BASE_URL` (`https://<your-app>.vercel.app` — used in password reset links)

### Database
- `DATABASE_URL` (`postgresql+psycopg://...` — preserve existing DB)
- *(Fallback if `DATABASE_URL` unset)*: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`

### Redis & Celery
- `REDIS_URL` (external TLS `rediss://...` or `redis://...` URL, e.g., Upstash / Redis Cloud free tier)
- `CELERY_BROKER_URL`
- `CELERY_RESULT_BACKEND`

### Email Delivery
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USE_TLS`, `SMTP_USE_SSL`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `EMAIL_FROM_NAME`
- *(Recommended for Render Free Tier)*: HTTP email API key (e.g., Resend / Brevo) because Render blocks outbound SMTP ports (`25`, `465`, `587`) on free web services.

### Storage & Bootstrap (Optional)
- `STORAGE_BACKEND` (`local` currently; requires S3-compatible upgrade for Render)
- `DATASET_STORAGE_DIR`, `AVATAR_STORAGE_DIR`, `ML_MODEL_STORAGE_DIR`
- `NEXORA_ADMIN_EMAIL`, `NEXORA_ADMIN_INITIAL_PASSWORD`, `NEXORA_ADMIN_NAME`

---

## 4. Existing Database & Alembic Migrations

- **ORM & Driver:** SQLAlchemy 2.0 + `psycopg[binary]` (`backend/requirements.txt`).
- **Alembic Config:** [backend/alembic/env.py](file:///d:/Coding/Nexora/backend/alembic/env.py) reads `settings.sqlalchemy_database_url` and registers `Base.metadata`.
- **CRITICAL BLOCKER:** `backend/alembic/versions/` is **empty** (only `.gitkeep`). Currently, `Base.metadata.create_all()` in `backend/app/main.py:45` only runs when `ENVIRONMENT != "production"`.
- **Required safe action (do NOT drop/reset DB):**
  1. Generate a baseline migration matching current models (`alembic revision --autogenerate -m "initial_schema"`).
  2. On the existing populated PostgreSQL database, run `alembic stamp head` (do **not** run destructive drops).
  3. On any brand-new empty DB, run `alembic upgrade head`.

---

## 5. Redis & Celery Deployment Requirements

Verified from [backend/app/tasks/celery_app.py](file:///d:/Coding/Nexora/backend/app/tasks/celery_app.py):

- Celery uses `CELERY_BROKER_URL` and `CELERY_RESULT_BACKEND` with tasks:
  - `app.tasks.health_tasks`
  - `app.tasks.dataset_tasks`
  - `app.tasks.cleaning_tasks`
  - `app.tasks.pipeline_tasks`
  - `app.tasks.ml_tasks`
- **External Redis:** Compatible free-tier provider such as **Upstash Redis** (`rediss://...`, note: verify Celery compatibility with a single DB `0` since Upstash does not support multiple DB indexes like `/1`, `/2`!).
- **Free-Tier Limitation:** Render Free Tier does **not** include a free Background Worker service for `celery -A app.tasks.celery_app worker`.
  - Options: (a) run async tasks synchronously on small files / fallback inside FastAPI while on free tier, or (b) upgrade to a paid Render worker (~$7/mo) or host the worker on another free-tier container runner.

---

## 6. Persistent File Storage Requirements

Verified from `backend/app/core/config.py` and `backend/app/utils/file_storage.py`:

- Currently **`STORAGE_BACKEND = "local"`**, writing to:
  - `./storage/datasets`
  - `./storage/models`
  - `./storage/avatars`
- **CRITICAL BLOCKER:** Render Free Tier uses an **ephemeral filesystem**. Every restart, spin-down, or redeploy permanently deletes local uploads, trained ML models, and user avatars.
- **Recommended fix:** Add an S3-compatible storage backend (e.g., **Cloudflare R2** free tier — 10 GB free, zero egress fees, or **Backblaze B2** / **Supabase Storage S3**).

---

## 7. Email Delivery Compatibility (Render Free Tier)

- [backend/app/services/email_service.py](file:///d:/Coding/Nexora/backend/app/services/email_service.py) uses Python `smtplib` over ports `587` (STARTTLS) or `465` (SSL).
- **CRITICAL LIMITATION:** Render Free Web Services block outbound SMTP ports (`25`, `465`, `587`). Password reset emails will fail with `503` on Render Free Tier unless switched to an **HTTPS email API** (e.g., **Resend**, **Brevo**, or **SendGrid** over port `443`).

---

## 8. Free-Tier Limitations Summary

| Area | Limitation on Free Tier | Impact |
| --- | --- | --- |
| Render Web Service | Sleeps after 15 min idle | First request after sleep takes ~30–60s cold start |
| Render Disk | Ephemeral (no free persistent disk) | Local datasets/models/avatars wiped on restart |
| Render Workers | No free Celery worker | Background DAG/ML/large-CSV jobs need sync fallback or paid worker |
| Render SMTP | Ports 25/465/587 blocked | Password reset requires HTTPS email API (Resend/Brevo) |
| Upstash Redis | Single DB index (`0`) | Cannot use `/0`, `/1`, `/2` separate Redis DB numbers |
| `/api/v1/health` | Returns `503` if Redis is down | External Redis must be configured before Render health checks pass |

---

## 9. Local-Only URLs & Security Notes

- `CORS_ORIGINS` default in `config.py:27` contains only `localhost:5173`, `127.0.0.1:5173`, `localhost:3000` — **must** override on Render with exact Vercel domain(s).
- `FRONTEND_BASE_URL` default is `http://localhost:5173` — **must** override on Render with exact Vercel domain.
- `vite.config.ts:17` uses `http://localhost:8000` for local dev proxy only.
- `backend/requirements.txt` uses version ranges (`>=...,<...`) — pin exact tested versions before production.
- No real secrets or `.env` files are committed to `main`.

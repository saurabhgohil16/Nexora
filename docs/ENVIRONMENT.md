# NEXORA — Environment Variables

All environment variables are documented in `.env.example`. Copy `.env.example` to `.env` before running locally or with Docker Compose.

## Backend Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `APP_NAME` | `NEXORA API` | Service display name in OpenAPI and health checks |
| `APP_VERSION` | `0.1.0` | Semantic API version |
| `ENVIRONMENT` | `development` | Runtime environment (`development`, `staging`, `production`) |
| `DEBUG` | `true` | Enables debug behaviors |
| `API_V1_PREFIX` | `/api/v1` | URL prefix for versioned API routes |
| `LOG_LEVEL` | `INFO` | Root logging level (`DEBUG`, `INFO`, `WARNING`, `ERROR`) |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000` | Comma-separated list of allowed CORS origins |
| `POSTGRES_HOST` | `localhost` | PostgreSQL hostname (`postgres` inside Docker Compose) |
| `POSTGRES_PORT` | `5432` | PostgreSQL port |
| `POSTGRES_USER` | `nexora` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `nexora_dev_password` | PostgreSQL password |
| `POSTGRES_DB` | `nexora` | PostgreSQL database name |
| `DATABASE_URL` | `postgresql+psycopg://...` | Full SQLAlchemy connection URI (overrides host/port/user/db if set) |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis connection URL for caching and health checks |
| `CELERY_BROKER_URL` | `redis://localhost:6379/1` | Redis broker URL for Celery task queue |
| `CELERY_RESULT_BACKEND` | `redis://localhost:6379/2` | Redis backend URL for Celery task results |

## Frontend Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api/v1` | Base URL used by Axios (`src/services/api.ts`) |
| `VITE_PROXY_TARGET` | `http://localhost:8000` | Vite dev server proxy target for `/api` (`http://backend:8000` in Docker) |

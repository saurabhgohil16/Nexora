from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.admin_bootstrap import bootstrap_super_admin
from app.core.config import settings
from app.core.database import SessionLocal, check_db_connection, engine
from app.core.logging import RequestLoggingMiddleware, logger
from app.core.redis import check_redis_connection
from app.models import Base


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard HTTP security headers to all API responses."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Startup and shutdown lifecycle hooks."""
    if settings.ENVIRONMENT.lower() == "production":
        if "change-me" in settings.JWT_SECRET_KEY:
            raise RuntimeError(
                "JWT_SECRET_KEY must be set to a strong secret in production."
            )
        if not settings.DATABASE_URL and settings.POSTGRES_PASSWORD == "nexora_dev_password":
            raise RuntimeError(
                "POSTGRES_PASSWORD must be overridden in production."
            )
    logger.info("Starting %s (%s)", settings.APP_NAME, settings.ENVIRONMENT)
    pg_ok, pg_detail = check_db_connection()
    redis_ok, redis_detail = check_redis_connection()
    logger.info("PostgreSQL status: %s (%s)", "up" if pg_ok else "down", pg_detail)
    logger.info("Redis status: %s (%s)", "up" if redis_ok else "down", redis_detail)
    if pg_ok and settings.ENVIRONMENT.lower() != "production":
        Base.metadata.create_all(bind=engine)
        if engine.dialect.name == "postgresql":
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_filename VARCHAR(255)"
                    )
                )
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSON NOT NULL DEFAULT '{}'"
                    )
                )
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN IF NOT EXISTS system_role VARCHAR(32) NOT NULL DEFAULT 'USER'"
                    )
                )
        with SessionLocal() as db:
            bootstrap_super_admin(db)
    yield
    logger.info("Shutting down %s", settings.APP_NAME)


def create_application() -> FastAPI:
    is_prod = settings.ENVIRONMENT.lower() == "production"
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="NEXORA Intelligent Data Analytics & Engineering Platform API",
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else f"{settings.API_V1_PREFIX}/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestLoggingMiddleware)

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error"},
        )

    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/", tags=["Root"])
    def root() -> dict[str, str]:
        return {
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "docs": "/docs",
            "health": f"{settings.API_V1_PREFIX}/health",
        }

    return app


app = create_application()

from datetime import datetime, timezone

from app.core.config import settings
from app.core.database import check_db_connection
from app.core.redis import check_redis_connection
from app.schemas.health import DependencyStatus, HealthResponse


def get_system_health() -> HealthResponse:
    """Aggregate health status across API, PostgreSQL, and Redis."""
    pg_ok, pg_detail = check_db_connection()
    redis_ok, redis_detail = check_redis_connection()

    all_up = pg_ok and redis_ok
    return HealthResponse(
        status="healthy" if all_up else "degraded",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp=datetime.now(timezone.utc),
        dependencies={
            "postgresql": DependencyStatus(
                status="up" if pg_ok else "down",
                detail=pg_detail,
            ),
            "redis": DependencyStatus(
                status="up" if redis_ok else "down",
                detail=redis_detail,
            ),
        },
    )

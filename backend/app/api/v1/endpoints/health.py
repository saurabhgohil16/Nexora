from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.schemas.health import HealthResponse
from app.services.health_service import get_system_health

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="System Health Check",
    description="Check API, PostgreSQL, and Redis readiness.",
)
def health_check() -> JSONResponse:
    health = get_system_health()
    http_status = (
        status.HTTP_200_OK
        if health.status == "healthy"
        else status.HTTP_503_SERVICE_UNAVAILABLE
    )
    return JSONResponse(status_code=http_status, content=health.model_dump(mode="json"))

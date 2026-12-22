from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class DependencyStatus(BaseModel):
    """Health status of a backing infrastructure dependency."""

    status: Literal["up", "down"]
    detail: str


class HealthResponse(BaseModel):
    """Structured API health-check payload."""

    status: Literal["healthy", "degraded"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    dependencies: dict[str, DependencyStatus]

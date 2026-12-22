from typing import Any, Literal
import uuid

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.services.bi_dashboard_service import BIDashboardService
from app.services.report_service import ReportService

router = APIRouter(
    prefix="/workspaces/{workspace_id}",
    tags=["BI Dashboard & Reports"],
)


class ReportGenerateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    report_format: Literal["pdf", "xlsx", "csv"] = "pdf"
    dataset_id: uuid.UUID | None = None
    include_metadata: bool = True
    include_quality: bool = True
    include_eda: bool = True
    include_visualizations: bool = True
    include_pipelines: bool = True
    include_ml: bool = True


@router.get(
    "/dashboard",
    summary="Get real-time workspace BI dashboard metrics, trends, and activity",
)
def get_workspace_dashboard(
    workspace_id: uuid.UUID,
    days: int | None = Query(default=30, ge=0, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return BIDashboardService(db).get_dashboard(
        user=current_user,
        workspace_id=workspace_id,
        days=days if days and days > 0 else None,
    )


@router.get(
    "/reports",
    summary="List generated reports in workspace",
)
def list_workspace_reports(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    return ReportService(db).list_reports(
        user=current_user, workspace_id=workspace_id
    )


@router.post(
    "/reports/export",
    summary="Generate and download a PDF, Excel, or CSV analytical report",
)
def export_workspace_report(
    workspace_id: uuid.UUID,
    payload: ReportGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    sections = {
        "include_metadata": payload.include_metadata,
        "include_quality": payload.include_quality,
        "include_eda": payload.include_eda,
        "include_visualizations": payload.include_visualizations,
        "include_pipelines": payload.include_pipelines,
        "include_ml": payload.include_ml,
    }
    content, filename, media_type = ReportService(db).generate_report_bytes(
        user=current_user,
        workspace_id=workspace_id,
        title=payload.title,
        report_format=payload.report_format,
        dataset_id=payload.dataset_id,
        sections=sections,
    )
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

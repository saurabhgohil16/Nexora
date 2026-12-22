import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.cleaning import (
    CleaningOperationRequest,
    CleaningPreviewResponse,
    DataQualityReportResponse,
    TransformationOperationResponse,
)
from app.schemas.dataset import DatasetDetailResponse
from app.services.cleaning_service import CleaningService
from app.services.quality_service import QualityService

router = APIRouter(
    prefix="/workspaces/{workspace_id}/datasets/{dataset_id}",
    tags=["Data Cleaning & Quality"],
)


@router.post(
    "/cleaning/preview",
    response_model=CleaningPreviewResponse,
    summary="Preview a cleaning operation without mutating the dataset",
)
def preview_cleaning(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    payload: CleaningOperationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CleaningPreviewResponse:
    return CleaningService(db).preview_operation(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        payload=payload,
    )


@router.post(
    "/cleaning/apply",
    response_model=TransformationOperationResponse,
    summary="Apply a cleaning operation and generate a new dataset version",
)
def apply_cleaning(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    payload: CleaningOperationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransformationOperationResponse:
    return CleaningService(db).apply_operation(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        payload=payload,
    )


@router.get(
    "/cleaning/history",
    response_model=list[TransformationOperationResponse],
    summary="Get transformation history for a dataset",
)
def get_cleaning_history(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TransformationOperationResponse]:
    return CleaningService(db).list_history(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )


@router.post(
    "/versions/{version_number}/restore",
    response_model=DatasetDetailResponse,
    summary="Restore an earlier dataset version",
)
def restore_dataset_version(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    version_number: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetailResponse:
    return CleaningService(db).restore_version(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        version_number=version_number,
    )


@router.get(
    "/quality",
    response_model=DataQualityReportResponse,
    summary="Get data quality report for current dataset version",
)
def get_quality_report(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DataQualityReportResponse:
    return QualityService(db).get_latest_report(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )


@router.post(
    "/quality/assess",
    response_model=DataQualityReportResponse,
    summary="Run fresh data quality assessment on dataset",
)
def run_quality_check(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DataQualityReportResponse:
    return QualityService(db).assess_quality(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )

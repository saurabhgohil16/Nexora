import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.cleaning import DataQualityReport
from app.models.dataset import Dataset, DatasetStatus
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.repositories.dataset_repository import DatasetRepository
from app.schemas.cleaning import DataQualityReportResponse
from app.services.workspace_service import WorkspaceService
from app.tasks.cleaning_tasks import run_quality_assessment


class QualityService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ds_repo = DatasetRepository(db)
        self.ws_service = WorkspaceService(db)

    def _get_ready_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        min_role: WorkspaceRole = WorkspaceRole.VIEWER,
    ) -> Dataset:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        dataset = self.ds_repo.get_in_workspace(workspace_id, dataset_id)
        if not dataset:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset not found",
            )
        if dataset.status != DatasetStatus.READY:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Quality assessment requires a ready dataset",
            )
        return dataset

    def get_latest_report(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> DataQualityReportResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(DataQualityReport)
            .where(
                DataQualityReport.dataset_id == dataset.id,
                DataQualityReport.version_number == dataset.current_version,
            )
            .order_by(DataQualityReport.created_at.desc())
            .limit(1)
        )
        report = self.db.scalar(stmt)
        if not report:
            report = run_quality_assessment(dataset, self.db)
        return DataQualityReportResponse.model_validate(report)

    def assess_quality(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> DataQualityReportResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        report = run_quality_assessment(dataset, self.db)
        return DataQualityReportResponse.model_validate(report)

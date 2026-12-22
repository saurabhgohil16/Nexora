from pathlib import Path
from typing import Any
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analytics.eda_engine import compute_eda_report
from app.analytics.visualization_engine import ChartConfigError, compute_chart_data
from app.models.dataset import Dataset, DatasetStatus
from app.models.user import User
from app.models.visualization import SavedVisualization
from app.models.workspace import WorkspaceRole
from app.repositories.dataset_repository import DatasetRepository
from app.schemas.visualization import (
    ChartPreviewRequest,
    SavedVisualizationResponse,
    VisualizationCreateRequest,
    VisualizationUpdateRequest,
)
from app.services.activity_service import record_activity
from app.services.workspace_service import WorkspaceService


class EdaVisualizationService:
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
                detail="Dataset is not ready for analysis",
            )
        return dataset

    def get_eda(
        self, *, user: User, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> dict[str, Any]:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        report = compute_eda_report(Path(dataset.storage_path), dataset.file_format)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="eda_viewed",
            description=f"Computed EDA report for '{dataset.name}'",
            entity_id=str(dataset.id),
        )
        return report

    def preview_chart(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        payload: ChartPreviewRequest,
    ) -> dict[str, Any]:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=payload.dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        try:
            return compute_chart_data(
                Path(dataset.storage_path),
                dataset.file_format,
                chart_type=payload.chart_type,
                config=payload.config.model_dump(),
            )
        except ChartConfigError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

    def list_visualizations(
        self, *, user: User, workspace_id: uuid.UUID
    ) -> list[SavedVisualizationResponse]:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(SavedVisualization)
            .where(SavedVisualization.workspace_id == workspace_id)
            .order_by(SavedVisualization.updated_at.desc())
        )
        items = list(self.db.scalars(stmt).all())
        return [SavedVisualizationResponse.model_validate(v) for v in items]

    def create_visualization(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        payload: VisualizationCreateRequest,
    ) -> SavedVisualizationResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=payload.dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        # Validate chart compatibility before saving
        try:
            compute_chart_data(
                Path(dataset.storage_path),
                dataset.file_format,
                chart_type=payload.chart_type,
                config=payload.config.model_dump(),
            )
        except ChartConfigError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        viz = SavedVisualization(
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            created_by_id=user.id,
            title=payload.title.strip(),
            chart_type=payload.chart_type,
            config=payload.config.model_dump(),
        )
        self.db.add(viz)
        self.db.commit()
        self.db.refresh(viz)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="visualization_created",
            description=f"Created {viz.chart_type} visualization '{viz.title}'",
            entity_id=str(viz.id),
        )
        return SavedVisualizationResponse.model_validate(viz)

    def _get_viz(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        viz_id: uuid.UUID,
        min_role: WorkspaceRole,
    ) -> SavedVisualization:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        stmt = select(SavedVisualization).where(
            SavedVisualization.workspace_id == workspace_id,
            SavedVisualization.id == viz_id,
        )
        viz = self.db.scalar(stmt)
        if not viz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Saved visualization not found",
            )
        return viz

    def update_visualization(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        viz_id: uuid.UUID,
        payload: VisualizationUpdateRequest,
    ) -> SavedVisualizationResponse:
        viz = self._get_viz(
            user=user,
            workspace_id=workspace_id,
            viz_id=viz_id,
            min_role=WorkspaceRole.EDITOR,
        )
        if payload.title is not None:
            viz.title = payload.title.strip()
        if payload.chart_type is not None:
            viz.chart_type = payload.chart_type
        if payload.config is not None:
            viz.config = payload.config.model_dump()

        # Re-validate if chart_type or config changed
        if payload.chart_type is not None or payload.config is not None:
            dataset = self._get_ready_dataset(
                user=user,
                workspace_id=workspace_id,
                dataset_id=viz.dataset_id,
                min_role=WorkspaceRole.EDITOR,
            )
            try:
                compute_chart_data(
                    Path(dataset.storage_path),
                    dataset.file_format,
                    chart_type=viz.chart_type,
                    config=viz.config,
                )
            except ChartConfigError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=str(exc),
                ) from exc

        self.db.commit()
        self.db.refresh(viz)
        return SavedVisualizationResponse.model_validate(viz)

    def delete_visualization(
        self, *, user: User, workspace_id: uuid.UUID, viz_id: uuid.UUID
    ) -> None:
        viz = self._get_viz(
            user=user,
            workspace_id=workspace_id,
            viz_id=viz_id,
            min_role=WorkspaceRole.EDITOR,
        )
        self.db.delete(viz)
        self.db.commit()

    def get_visualization_data(
        self, *, user: User, workspace_id: uuid.UUID, viz_id: uuid.UUID
    ) -> dict[str, Any]:
        viz = self._get_viz(
            user=user,
            workspace_id=workspace_id,
            viz_id=viz_id,
            min_role=WorkspaceRole.VIEWER,
        )
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=viz.dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        return compute_chart_data(
            Path(dataset.storage_path),
            dataset.file_format,
            chart_type=viz.chart_type,
            config=viz.config,
        )

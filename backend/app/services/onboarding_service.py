from datetime import datetime, timezone
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity_report import GeneratedReport, WorkspaceActivity
from app.models.cleaning import DataQualityReport, TransformationOperation
from app.models.dataset import Dataset, DatasetStatus
from app.models.ml_model import MLModel
from app.models.onboarding import OnboardingProgress
from app.models.pipeline import PipelineWorkflow
from app.models.user import User
from app.models.visualization import SavedVisualization
from app.models.workspace import WorkspaceMembership
from app.schemas.onboarding import (
    ChecklistItemResponse,
    OnboardingProgressResponse,
    OnboardingProgressUpdateRequest,
    OnboardingStatusResponse,
)
from app.services.workspace_service import WorkspaceService


class OnboardingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ws_service = WorkspaceService(db)

    def get_or_create_progress(self, user_id: uuid.UUID) -> OnboardingProgress:
        stmt = select(OnboardingProgress).where(OnboardingProgress.user_id == user_id)
        record = self.db.scalar(stmt)
        if record is None:
            record = OnboardingProgress(
                user_id=user_id,
                welcome_completed=False,
                welcome_skipped=False,
                completed_tours=[],
                tour_progress={},
                checklist_dismissed=False,
            )
            self.db.add(record)
            self.db.commit()
            self.db.refresh(record)
        return record

    def _has_any(self, model_cls, *filters) -> bool:
        stmt = select(model_cls.id).where(*filters).limit(1)
        return self.db.scalar(stmt) is not None

    def _compute_checklist(
        self, user: User, workspace_id: uuid.UUID | None
    ) -> list[ChecklistItemResponse]:
        if workspace_id is not None:
            self.ws_service.require_member(
                workspace_id=workspace_id,
                user_id=user.id,
            )
            ws_ids = [workspace_id]
        else:
            ws_ids = list(
                self.db.scalars(
                    select(WorkspaceMembership.workspace_id).where(
                        WorkspaceMembership.user_id == user.id
                    )
                ).all()
            )

        has_workspace = len(ws_ids) > 0
        has_dataset = has_workspace and self._has_any(
            Dataset, Dataset.workspace_id.in_(ws_ids)
        )
        has_ready_dataset = has_workspace and self._has_any(
            Dataset,
            Dataset.workspace_id.in_(ws_ids),
            Dataset.status == DatasetStatus.READY,
        )
        has_quality = has_workspace and self._has_any(
            DataQualityReport, DataQualityReport.workspace_id.in_(ws_ids)
        )
        has_cleaning = has_workspace and self._has_any(
            TransformationOperation,
            TransformationOperation.workspace_id.in_(ws_ids),
        )
        has_eda = has_workspace and self._has_any(
            WorkspaceActivity,
            WorkspaceActivity.workspace_id.in_(ws_ids),
            WorkspaceActivity.action_type == "eda_viewed",
        )
        has_viz = has_workspace and self._has_any(
            SavedVisualization, SavedVisualization.workspace_id.in_(ws_ids)
        )
        has_pipeline_or_ml = has_workspace and (
            self._has_any(
                PipelineWorkflow, PipelineWorkflow.workspace_id.in_(ws_ids)
            )
            or self._has_any(MLModel, MLModel.workspace_id.in_(ws_ids))
        )
        has_report = has_workspace and self._has_any(
            GeneratedReport, GeneratedReport.workspace_id.in_(ws_ids)
        )

        return [
            ChecklistItemResponse(
                id="explore_workspace",
                title="Explore your workspace",
                description="Review your active workspace and role permissions.",
                route="/app/settings/workspace",
                completed=has_workspace,
            ),
            ChecklistItemResponse(
                id="upload_dataset",
                title="Upload your first dataset",
                description="Upload a CSV, XLSX, or XLS file into your workspace.",
                route="/app/datasets",
                completed=has_dataset,
            ),
            ChecklistItemResponse(
                id="preview_dataset",
                title="Profile & preview your dataset",
                description="Wait for schema profiling and inspect rows in the dataset preview.",
                route="/app/datasets",
                completed=has_ready_dataset,
            ),
            ChecklistItemResponse(
                id="check_quality",
                title="Run a data quality check",
                description="Evaluate completeness, uniqueness, validity, and outliers.",
                route="/app/quality",
                completed=has_quality,
            ),
            ChecklistItemResponse(
                id="clean_dataset",
                title="Clean your dataset",
                description="Apply a transformation in the Data Cleaning Studio.",
                route="/app/cleaning",
                completed=has_cleaning,
                optional=True,
            ),
            ChecklistItemResponse(
                id="explore_eda",
                title="Explore data using EDA",
                description="Compute numerical statistics, distributions, and correlations.",
                route="/app/eda",
                completed=has_eda,
            ),
            ChecklistItemResponse(
                id="create_visualization",
                title="Create a visualization",
                description="Save a chart in the Visualization Studio.",
                route="/app/visualizations",
                completed=has_viz,
                optional=True,
            ),
            ChecklistItemResponse(
                id="pipeline_or_ml",
                title="Build a pipeline or train an ML model",
                description="Create a DAG workflow or train a predictive model.",
                route="/app/pipelines",
                completed=has_pipeline_or_ml,
                optional=True,
            ),
            ChecklistItemResponse(
                id="generate_report",
                title="Generate an executive report",
                description="Export a PDF, Excel, or CSV report from the Reports Center.",
                route="/app/reports",
                completed=has_report,
                optional=True,
            ),
        ]

    def get_status(
        self, user: User, workspace_id: uuid.UUID | None = None
    ) -> OnboardingStatusResponse:
        progress = self.get_or_create_progress(user.id)
        checklist = self._compute_checklist(user, workspace_id)
        completed_count = sum(1 for item in checklist if item.completed)
        return OnboardingStatusResponse(
            progress=OnboardingProgressResponse.model_validate(progress),
            checklist=checklist,
            completed_count=completed_count,
            total_count=len(checklist),
        )

    def update_progress(
        self, user: User, payload: OnboardingProgressUpdateRequest
    ) -> OnboardingStatusResponse:
        progress = self.get_or_create_progress(user.id)

        if payload.welcome_completed is not None:
            progress.welcome_completed = payload.welcome_completed
        if payload.welcome_skipped is not None:
            progress.welcome_skipped = payload.welcome_skipped
        if payload.checklist_dismissed is not None:
            progress.checklist_dismissed = payload.checklist_dismissed
        if payload.last_academy_slug is not None:
            progress.last_academy_slug = payload.last_academy_slug

        if payload.complete_tour_id:
            existing = list(progress.completed_tours or [])
            if payload.complete_tour_id not in existing:
                existing.append(payload.complete_tour_id)
            progress.completed_tours = existing

        if payload.tour_step_update:
            merged = dict(progress.tour_progress or {})
            for k, v in payload.tour_step_update.items():
                if isinstance(v, int) and v >= 0:
                    merged[k] = v
            progress.tour_progress = merged

        progress.last_updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(progress)
        return self.get_status(user, payload.workspace_id)

    def reset_tours(
        self, user: User, workspace_id: uuid.UUID | None = None
    ) -> OnboardingStatusResponse:
        progress = self.get_or_create_progress(user.id)
        progress.completed_tours = []
        progress.tour_progress = {}
        progress.last_updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(progress)
        return self.get_status(user, workspace_id)

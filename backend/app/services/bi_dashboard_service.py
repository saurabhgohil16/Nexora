from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity_report import WorkspaceActivity
from app.models.cleaning import DataQualityReport
from app.models.dataset import Dataset
from app.models.ml_model import MLModel, MLTrainingStatus
from app.models.pipeline import PipelineExecution, PipelineExecutionStatus
from app.models.user import User
from app.models.visualization import SavedVisualization
from app.models.workspace import WorkspaceRole
from app.services.workspace_service import WorkspaceService


class BIDashboardService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ws_service = WorkspaceService(db)

    def get_dashboard(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        days: int | None = 30,
    ) -> dict[str, Any]:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )

        cutoff: datetime | None = None
        if days and days > 0:
            cutoff = datetime.now(timezone.utc) - timedelta(days=days)

        def _after_cutoff(dt: datetime) -> bool:
            if not cutoff:
                return True
            aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
            return aware >= cutoff

        datasets = list(
            self.db.scalars(
                select(Dataset)
                .where(Dataset.workspace_id == workspace_id)
                .order_by(Dataset.created_at.desc())
            ).all()
        )
        filtered_datasets = [d for d in datasets if _after_cutoff(d.created_at)]

        executions = list(
            self.db.scalars(
                select(PipelineExecution)
                .where(PipelineExecution.workspace_id == workspace_id)
                .order_by(PipelineExecution.created_at.desc())
            ).all()
        )
        filtered_executions = [e for e in executions if _after_cutoff(e.created_at)]

        visualizations = list(
            self.db.scalars(
                select(SavedVisualization).where(
                    SavedVisualization.workspace_id == workspace_id
                )
            ).all()
        )
        filtered_viz = [v for v in visualizations if _after_cutoff(v.created_at)]

        models = list(
            self.db.scalars(
                select(MLModel)
                .where(MLModel.workspace_id == workspace_id)
                .order_by(MLModel.created_at.desc())
            ).all()
        )
        filtered_models = [m for m in models if _after_cutoff(m.created_at)]

        quality_reports = list(
            self.db.scalars(
                select(DataQualityReport)
                .where(DataQualityReport.workspace_id == workspace_id)
                .order_by(DataQualityReport.created_at.asc())
            ).all()
        )

        activities = list(
            self.db.scalars(
                select(WorkspaceActivity)
                .where(WorkspaceActivity.workspace_id == workspace_id)
                .order_by(WorkspaceActivity.created_at.desc())
                .limit(50)
            ).all()
        )
        filtered_activities = [a for a in activities if _after_cutoff(a.created_at)]

        # Latest quality score per dataset
        latest_quality_by_ds: dict[uuid.UUID, DataQualityReport] = {}
        for qr in quality_reports:
            latest_quality_by_ds[qr.dataset_id] = qr

        avg_quality: float | None = None
        if latest_quality_by_ds:
            scores = [r.overall_score for r in latest_quality_by_ds.values()]
            avg_quality = round(sum(scores) / len(scores), 2)

        total_records = sum(d.row_count or 0 for d in filtered_datasets)
        successful_execs = sum(
            1
            for e in filtered_executions
            if e.status == PipelineExecutionStatus.COMPLETED
        )
        failed_execs = sum(
            1
            for e in filtered_executions
            if e.status == PipelineExecutionStatus.FAILED
        )

        # Daily trends
        upload_by_day: dict[str, dict[str, Any]] = defaultdict(
            lambda: {"date": "", "count": 0, "records": 0}
        )
        for d in filtered_datasets:
            day = d.created_at.strftime("%Y-%m-%d")
            upload_by_day[day]["date"] = day
            upload_by_day[day]["count"] += 1
            upload_by_day[day]["records"] += d.row_count or 0

        activity_by_day: dict[str, dict[str, Any]] = defaultdict(
            lambda: {"date": "", "count": 0}
        )
        for a in filtered_activities:
            day = a.created_at.strftime("%Y-%m-%d")
            activity_by_day[day]["date"] = day
            activity_by_day[day]["count"] += 1

        exec_by_day: dict[str, dict[str, Any]] = defaultdict(
            lambda: {"date": "", "completed": 0, "failed": 0}
        )
        for e in filtered_executions:
            day = e.created_at.strftime("%Y-%m-%d")
            exec_by_day[day]["date"] = day
            if e.status == PipelineExecutionStatus.COMPLETED:
                exec_by_day[day]["completed"] += 1
            elif e.status == PipelineExecutionStatus.FAILED:
                exec_by_day[day]["failed"] += 1

        ds_name_map = {d.id: d.name for d in datasets}
        quality_trends = [
            {
                "date": qr.created_at.strftime("%Y-%m-%d %H:%M"),
                "score": round(qr.overall_score, 2),
                "dataset_name": ds_name_map.get(qr.dataset_id, "Dataset"),
            }
            for qr in quality_reports[-15:]
            if _after_cutoff(qr.created_at)
        ]

        return {
            "kpis": {
                "total_datasets": len(filtered_datasets),
                "total_records_processed": int(total_records),
                "average_quality_score": avg_quality,
                "total_pipeline_executions": len(filtered_executions),
                "successful_executions": successful_execs,
                "failed_executions": failed_execs,
                "total_saved_visualizations": len(filtered_viz),
                "total_trained_models": len(
                    [m for m in filtered_models if m.status == MLTrainingStatus.READY]
                ),
            },
            "trends": {
                "dataset_uploads": sorted(upload_by_day.values(), key=lambda x: x["date"]),
                "processing_activity": sorted(
                    activity_by_day.values(), key=lambda x: x["date"]
                ),
                "quality_scores": quality_trends,
                "pipeline_executions": sorted(
                    exec_by_day.values(), key=lambda x: x["date"]
                ),
            },
            "recent_datasets": [
                {
                    "id": str(d.id),
                    "name": d.name,
                    "file_format": d.file_format,
                    "row_count": d.row_count,
                    "column_count": d.column_count,
                    "status": d.status.value,
                    "created_at": d.created_at.isoformat(),
                }
                for d in filtered_datasets[:5]
            ],
            "recent_activities": [
                {
                    "id": str(a.id),
                    "user_name": a.user_name,
                    "action_type": a.action_type,
                    "description": a.description,
                    "created_at": a.created_at.isoformat(),
                }
                for a in filtered_activities[:10]
            ],
            "recent_executions": [
                {
                    "id": str(e.id),
                    "workflow_id": str(e.workflow_id),
                    "status": e.status.value,
                    "duration_ms": e.duration_ms,
                    "created_at": e.created_at.isoformat(),
                }
                for e in filtered_executions[:5]
            ],
            "model_summaries": [
                {
                    "id": str(m.id),
                    "name": m.name,
                    "algorithm": m.algorithm,
                    "task_type": m.task_type.value,
                    "target_column": m.target_column,
                    "status": m.status.value,
                    "primary_metric": (
                        m.metrics.get("r2_score")
                        if m.task_type.value == "regression" and m.metrics
                        else (m.metrics.get("accuracy") if m.metrics else None)
                    ),
                    "created_at": m.created_at.isoformat(),
                }
                for m in filtered_models[:5]
            ],
        }

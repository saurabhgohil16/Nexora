from pathlib import Path
import uuid

from app.analytics.quality_engine import assess_dataset_quality
from app.core.database import SessionLocal
from app.core.logging import logger
from app.models.cleaning import DataQualityReport
from app.models.dataset import Dataset
from app.models.notification import NotificationCategory
from app.services.notification_service import emit_notification
from app.tasks.celery_app import celery_app


def run_quality_assessment(dataset: Dataset, db) -> DataQualityReport:
    """Assess dataset quality and persist a DataQualityReport."""
    result = assess_dataset_quality(Path(dataset.storage_path), dataset.file_format)
    report = DataQualityReport(
        workspace_id=dataset.workspace_id,
        dataset_id=dataset.id,
        version_number=dataset.current_version,
        overall_score=result["overall_score"],
        completeness_score=result["completeness_score"],
        uniqueness_score=result["uniqueness_score"],
        validity_score=result["validity_score"],
        consistency_score=result["consistency_score"],
        type_correctness_score=result["type_correctness_score"],
        missing_pct=result["missing_pct"],
        duplicate_pct=result["duplicate_pct"],
        invalid_count=result["invalid_count"],
        outlier_count=result["outlier_count"],
        column_metrics=result["column_metrics"],
        recommendations=result["recommendations"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    emit_notification(
        db,
        user_id=dataset.uploaded_by_id,
        workspace_id=dataset.workspace_id,
        category=NotificationCategory.QUALITY_COMPLETED,
        title="Data quality analysis completed",
        message=f"'{dataset.name}' scored {report.overall_score}/100.",
        resource_type="quality",
        resource_id=str(dataset.id),
        dedupe_key=f"qual_{dataset.id}_v{dataset.current_version}_{report.id}",
    )
    return report


@celery_app.task(name="nexora.quality.assess")
def assess_quality_task(dataset_id: str) -> dict[str, str]:
    """Celery background task for data quality assessment."""
    db = SessionLocal()
    try:
        dataset = db.get(Dataset, uuid.UUID(dataset_id))
        if not dataset:
            return {"status": "not_found", "dataset_id": dataset_id}
        report = run_quality_assessment(dataset, db)
        return {"status": "completed", "report_id": str(report.id)}
    except Exception:
        logger.exception("Quality assessment failed for dataset=%s", dataset_id)
        return {"status": "failed", "dataset_id": dataset_id}
    finally:
        db.close()

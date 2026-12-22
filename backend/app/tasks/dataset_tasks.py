from pathlib import Path
import uuid

from app.analytics.dataset_profiler import DatasetValidationError, profile_dataset
from app.core.database import SessionLocal
from app.core.logging import logger
from app.models.dataset import Dataset, DatasetStatus
from app.models.notification import NotificationCategory
from app.services.notification_service import emit_notification
from app.tasks.celery_app import celery_app


def run_dataset_profiling(dataset: Dataset, db_session) -> None:
    """Profile an uploaded dataset and update its metadata & status."""
    dataset.status = DatasetStatus.PROCESSING
    dataset.processing_error = None
    db_session.commit()

    try:
        profile = profile_dataset(Path(dataset.storage_path), dataset.file_format)
        dataset.row_count = profile["row_count"]
        dataset.column_count = profile["column_count"]
        dataset.schema_json = profile["schema_json"]
        dataset.profiling_summary = profile["profiling_summary"]
        dataset.status = DatasetStatus.READY
        dataset.processing_error = None

        if dataset.versions:
            latest = dataset.versions[0]
            latest.row_count = profile["row_count"]
            latest.column_count = profile["column_count"]
        db_session.commit()
        emit_notification(
            db_session,
            user_id=dataset.uploaded_by_id,
            workspace_id=dataset.workspace_id,
            category=NotificationCategory.DATASET_PROCESSED,
            title="Dataset processing completed",
            message=f"'{dataset.name}' is ready ({profile['row_count']} rows × {profile['column_count']} cols).",
            resource_type="dataset",
            resource_id=str(dataset.id),
            dedupe_key=f"ds_ready_{dataset.id}_v{dataset.current_version}",
        )
    except DatasetValidationError as exc:
        dataset.status = DatasetStatus.FAILED
        dataset.processing_error = str(exc)
        db_session.commit()
        emit_notification(
            db_session,
            user_id=dataset.uploaded_by_id,
            workspace_id=dataset.workspace_id,
            category=NotificationCategory.DATASET_FAILED,
            title="Dataset processing failed",
            message=f"'{dataset.name}' failed validation: {exc}",
            resource_type="dataset",
            resource_id=str(dataset.id),
            dedupe_key=f"ds_fail_{dataset.id}_v{dataset.current_version}",
        )
        logger.warning("Dataset validation failed id=%s: %s", dataset.id, exc)
    except Exception as exc:
        dataset.status = DatasetStatus.FAILED
        dataset.processing_error = f"Unexpected processing error: {exc}"
        db_session.commit()
        logger.exception("Dataset profiling failed id=%s", dataset.id)


@celery_app.task(name="nexora.datasets.process")
def process_dataset_task(dataset_id: str) -> dict[str, str]:
    """Celery background task for dataset profiling."""
    db = SessionLocal()
    try:
        dataset = db.get(Dataset, uuid.UUID(dataset_id))
        if not dataset:
            return {"status": "not_found", "dataset_id": dataset_id}
        run_dataset_profiling(dataset, db)
        return {"status": dataset.status.value, "dataset_id": dataset_id}
    finally:
        db.close()

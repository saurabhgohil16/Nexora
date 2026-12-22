from pathlib import Path
import time
import uuid

from app.core.database import SessionLocal
from app.core.logging import logger
from app.ml.ml_engine import MLValidationError, train_and_evaluate_model
from app.models.dataset import Dataset
from app.models.ml_model import MLModel, MLTrainingStatus
from app.models.notification import NotificationCategory
from app.services.notification_service import emit_notification
from app.tasks.celery_app import celery_app


def run_ml_training(model_record: MLModel, dataset: Dataset, db) -> None:
    """Execute Scikit-learn training and persist signed artifact + evaluation metrics."""
    t0 = time.perf_counter()
    model_record.status = MLTrainingStatus.TRAINING
    model_record.error_message = None
    db.commit()

    try:
        hp = model_record.hyperparameters or {}
        result = train_and_evaluate_model(
            file_path=Path(dataset.storage_path),
            file_format=dataset.file_format,
            workspace_id=model_record.workspace_id,
            model_id=model_record.id,
            task_type=model_record.task_type.value,
            algorithm=model_record.algorithm,
            target_column=model_record.target_column,
            feature_columns=model_record.feature_columns,
            test_size=float(hp.get("test_size", 0.2)),
            random_state=int(hp.get("random_state", 42)),
        )
        model_record.feature_schema = result["feature_schema"]
        model_record.metrics = result["metrics"]
        model_record.artifact_path = result["artifact_path"]
        model_record.status = MLTrainingStatus.READY
        model_record.training_duration_ms = int((time.perf_counter() - t0) * 1000)
        db.commit()
        db.refresh(model_record)
        emit_notification(
            db,
            user_id=model_record.created_by_id,
            workspace_id=model_record.workspace_id,
            category=NotificationCategory.ML_COMPLETED,
            title="ML model training completed",
            message=f"Model '{model_record.name}' ({model_record.algorithm}) is ready.",
            resource_type="ml",
            resource_id=str(model_record.id),
            dedupe_key=f"ml_ready_{model_record.id}",
        )
    except (MLValidationError, Exception) as exc:
        model_record.status = MLTrainingStatus.FAILED
        model_record.error_message = str(exc)
        model_record.training_duration_ms = int((time.perf_counter() - t0) * 1000)
        db.commit()
        db.refresh(model_record)
        emit_notification(
            db,
            user_id=model_record.created_by_id,
            workspace_id=model_record.workspace_id,
            category=NotificationCategory.ML_FAILED,
            title="ML model training failed",
            message=f"Model '{model_record.name}' failed: {exc}",
            resource_type="ml",
            resource_id=str(model_record.id),
            dedupe_key=f"ml_fail_{model_record.id}",
        )
        logger.warning("ML training failed id=%s: %s", model_record.id, exc)


@celery_app.task(name="nexora.ml.train")
def train_model_task(model_id: str) -> dict[str, str]:
    """Celery background task for ML model training."""
    db = SessionLocal()
    try:
        model_record = db.get(MLModel, uuid.UUID(model_id))
        if not model_record:
            return {"status": "not_found", "model_id": model_id}
        dataset = db.get(Dataset, model_record.dataset_id)
        if not dataset:
            model_record.status = MLTrainingStatus.FAILED
            model_record.error_message = "Source dataset no longer exists."
            db.commit()
            return {"status": "failed", "model_id": model_id}
        run_ml_training(model_record, dataset, db)
        return {"status": model_record.status.value, "model_id": model_id}
    finally:
        db.close()

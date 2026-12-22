from pathlib import Path
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.redis import check_redis_connection
from app.ml.ml_engine import (
    MLValidationError,
    delete_model_artifacts,
    predict_with_model,
    validate_training_config,
)
from app.models.dataset import DatasetStatus
from app.models.ml_model import MLModel, MLTrainingStatus
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.repositories.dataset_repository import DatasetRepository
from app.schemas.ml import (
    MLModelResponse,
    MLPredictRequest,
    MLPredictResponse,
    MLPredictionItem,
    MLTrainRequest,
)
from app.services.activity_service import record_activity
from app.services.workspace_service import WorkspaceService
from app.tasks.ml_tasks import run_ml_training, train_model_task


class MLService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ds_repo = DatasetRepository(db)
        self.ws_service = WorkspaceService(db)

    def _get_model(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        model_id: uuid.UUID,
        min_role: WorkspaceRole,
    ) -> MLModel:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        stmt = select(MLModel).where(
            MLModel.workspace_id == workspace_id,
            MLModel.id == model_id,
        )
        model_record = self.db.scalar(stmt)
        if not model_record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Trained model not found",
            )
        return model_record

    def list_models(
        self, *, user: User, workspace_id: uuid.UUID
    ) -> list[MLModelResponse]:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(MLModel)
            .where(MLModel.workspace_id == workspace_id)
            .order_by(MLModel.created_at.desc())
        )
        items = list(self.db.scalars(stmt).all())
        return [MLModelResponse.model_validate(m) for m in items]

    def get_model(
        self, *, user: User, workspace_id: uuid.UUID, model_id: uuid.UUID
    ) -> MLModelResponse:
        model_record = self._get_model(
            user=user,
            workspace_id=workspace_id,
            model_id=model_id,
            min_role=WorkspaceRole.VIEWER,
        )
        return MLModelResponse.model_validate(model_record)

    def train_model(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        payload: MLTrainRequest,
        use_async: bool = True,
    ) -> MLModelResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.EDITOR,
        )
        dataset = self.ds_repo.get_in_workspace(workspace_id, payload.dataset_id)
        if not dataset:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset not found in workspace",
            )
        if dataset.status != DatasetStatus.READY:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Dataset must be ready before training",
            )

        try:
            validate_training_config(
                file_path=Path(dataset.storage_path),
                file_format=dataset.file_format,
                task_type=payload.task_type.value,
                algorithm=payload.algorithm,
                target_column=payload.target_column,
                feature_columns=payload.feature_columns,
                test_size=payload.test_size,
            )
        except MLValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        model_record = MLModel(
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            dataset_version=dataset.current_version,
            created_by_id=user.id,
            name=payload.name.strip(),
            task_type=payload.task_type,
            algorithm=payload.algorithm,
            target_column=payload.target_column,
            feature_columns=payload.feature_columns,
            hyperparameters={
                "test_size": payload.test_size,
                "random_state": payload.random_state,
            },
            status=MLTrainingStatus.PENDING,
        )
        self.db.add(model_record)
        self.db.commit()
        self.db.refresh(model_record)

        if use_async:
            redis_ok, _ = check_redis_connection()
            if redis_ok:
                train_model_task.delay(str(model_record.id))
                return MLModelResponse.model_validate(model_record)

        run_ml_training(model_record, dataset, self.db)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="model_trained",
            description=f"Trained {model_record.algorithm} model '{model_record.name}'",
            entity_id=str(model_record.id),
        )
        return MLModelResponse.model_validate(model_record)

    def predict(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        model_id: uuid.UUID,
        payload: MLPredictRequest,
    ) -> MLPredictResponse:
        model_record = self._get_model(
            user=user,
            workspace_id=workspace_id,
            model_id=model_id,
            min_role=WorkspaceRole.VIEWER,
        )
        if model_record.status != MLTrainingStatus.READY or not model_record.artifact_path:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Model is not ready for prediction",
            )
        try:
            preds = predict_with_model(
                artifact_path=Path(model_record.artifact_path),
                feature_schema=model_record.feature_schema,
                task_type=model_record.task_type.value,
                records=payload.records,
            )
        except MLValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        return MLPredictResponse(
            model_id=model_record.id,
            model_name=model_record.name,
            task_type=model_record.task_type,
            predictions=[MLPredictionItem(**p) for p in preds],
        )

    def delete_model(
        self, *, user: User, workspace_id: uuid.UUID, model_id: uuid.UUID
    ) -> None:
        model_record = self._get_model(
            user=user,
            workspace_id=workspace_id,
            model_id=model_id,
            min_role=WorkspaceRole.EDITOR,
        )
        delete_model_artifacts(workspace_id, model_record.id)
        self.db.delete(model_record)
        self.db.commit()

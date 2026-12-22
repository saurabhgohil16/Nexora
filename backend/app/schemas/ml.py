from datetime import datetime
from typing import Any
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.ml_model import MLTaskType, MLTrainingStatus


class MLTrainRequest(BaseModel):
    dataset_id: uuid.UUID
    name: str = Field(..., min_length=1, max_length=200)
    task_type: MLTaskType
    algorithm: str = Field(..., min_length=1, max_length=64)
    target_column: str = Field(..., min_length=1, max_length=200)
    feature_columns: list[str] = Field(..., min_length=1)
    test_size: float = Field(default=0.2, ge=0.1, le=0.5)
    random_state: int = Field(default=42, ge=0, le=999999)


class MLPredictRequest(BaseModel):
    records: list[dict[str, Any]] = Field(..., min_length=1, max_length=1000)


class MLPredictionItem(BaseModel):
    prediction: Any
    probabilities: dict[str, float] | None = None


class MLPredictResponse(BaseModel):
    model_id: uuid.UUID
    model_name: str
    task_type: MLTaskType
    predictions: list[MLPredictionItem]


class MLModelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    dataset_id: uuid.UUID
    dataset_version: int
    created_by_id: uuid.UUID | None
    name: str
    task_type: MLTaskType
    algorithm: str
    target_column: str
    feature_columns: list[str]
    feature_schema: list[dict[str, str]]
    hyperparameters: dict[str, Any]
    metrics: dict[str, Any] | None
    status: MLTrainingStatus
    error_message: str | None
    training_duration_ms: int | None
    created_at: datetime
    updated_at: datetime

from datetime import datetime
from typing import Any, Literal
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.cleaning import OperationStatus

CleaningOperationType = Literal[
    "detect_missing",
    "fill_missing_numeric",
    "fill_missing_categorical",
    "remove_duplicates",
    "rename_columns",
    "delete_columns",
    "convert_dtype",
    "filter_rows",
    "remove_unwanted_records",
    "standardize_text",
    "numeric_transform",
    "sort_records",
]


class CleaningOperationRequest(BaseModel):
    operation_name: CleaningOperationType
    parameters: dict[str, Any] = Field(default_factory=dict)


class CleaningPreviewResponse(BaseModel):
    operation_name: str
    affected_columns: list[str]
    affected_rows: int
    rows_before: int
    rows_after: int
    columns_before: int
    columns_after: int
    before_columns: list[str]
    after_columns: list[str]
    before_sample: list[dict[str, Any]]
    after_sample: list[dict[str, Any]]


class TransformationOperationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    dataset_id: uuid.UUID
    user_id: uuid.UUID | None
    user_name: str | None
    version_number: int
    operation_name: str
    parameters: dict[str, Any]
    status: OperationStatus
    affected_rows: int
    affected_columns: list[str]
    error_message: str | None
    executed_at: datetime


class ColumnQualityMetric(BaseModel):
    column: str
    dtype: str
    missing_count: int
    missing_pct: float
    invalid_count: int
    inconsistent_count: int
    outlier_count: int
    quality_score: float


class QualityRecommendation(BaseModel):
    severity: str
    column: str
    message: str
    suggested_operation: str


class DataQualityReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    dataset_id: uuid.UUID
    version_number: int
    overall_score: float
    completeness_score: float
    uniqueness_score: float
    validity_score: float
    consistency_score: float
    type_correctness_score: float
    missing_pct: float
    duplicate_pct: float
    invalid_count: int
    outlier_count: int
    column_metrics: list[ColumnQualityMetric]
    recommendations: list[QualityRecommendation]
    created_at: datetime

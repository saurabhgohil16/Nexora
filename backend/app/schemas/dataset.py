from datetime import datetime
from typing import Any
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.dataset import DatasetStatus


class ColumnSchemaItem(BaseModel):
    name: str
    dtype: str
    semantic_type: str
    nullable: bool
    missing_count: int
    missing_pct: float
    unique_count: int
    sample_values: list[Any] = []
    min: Any | None = None
    max: Any | None = None
    mean: Any | None = None


class ProfilingSummary(BaseModel):
    total_cells: int
    total_missing: int
    missing_pct: float
    duplicate_rows: int
    memory_bytes: int


class DatasetVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    dataset_id: uuid.UUID
    version_number: int
    note: str | None
    file_format: str
    file_size_bytes: int
    row_count: int | None
    column_count: int | None
    created_at: datetime


class DatasetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    uploaded_by_id: uuid.UUID | None
    name: str
    original_filename: str
    file_format: str
    file_size_bytes: int
    row_count: int | None
    column_count: int | None
    status: DatasetStatus
    processing_error: str | None
    current_version: int
    created_at: datetime
    updated_at: datetime


class DatasetDetailResponse(DatasetResponse):
    schema_json: list[ColumnSchemaItem] | None = None
    profiling_summary: ProfilingSummary | None = None
    versions: list[DatasetVersionResponse] = []


class DatasetListResponse(BaseModel):
    items: list[DatasetResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DatasetPreviewRow(BaseModel):
    row_number: int
    data: dict[str, Any]


class DatasetPreviewResponse(BaseModel):
    dataset_id: uuid.UUID
    name: str
    columns: list[str]
    schema_json: list[ColumnSchemaItem] = []
    rows: list[DatasetPreviewRow]
    total_rows: int
    page: int
    page_size: int
    total_pages: int


class DatasetRenameRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)


class DatasetVersionCreateRequest(BaseModel):
    note: str | None = Field(default=None, max_length=300)

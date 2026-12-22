from datetime import datetime
from typing import Any, Literal
import uuid

from pydantic import BaseModel, ConfigDict, Field

ChartType = Literal[
    "bar",
    "line",
    "pie",
    "scatter",
    "histogram",
    "area",
    "heatmap",
]
AggregationType = Literal["count", "sum", "avg", "min", "max"]


class ChartFilterItem(BaseModel):
    column: str
    operator: str = "not_null"
    value: Any | None = None


class ChartConfigPayload(BaseModel):
    x_axis: str | None = None
    y_axis: str | None = None
    aggregation: AggregationType = "count"
    x_label: str | None = None
    y_label: str | None = None
    color: str = "#165E73"
    filters: list[ChartFilterItem] = Field(default_factory=list)


class ChartPreviewRequest(BaseModel):
    dataset_id: uuid.UUID
    chart_type: ChartType
    config: ChartConfigPayload


class VisualizationCreateRequest(BaseModel):
    dataset_id: uuid.UUID
    title: str = Field(..., min_length=1, max_length=200)
    chart_type: ChartType
    config: ChartConfigPayload


class VisualizationUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    chart_type: ChartType | None = None
    config: ChartConfigPayload | None = None


class SavedVisualizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workspace_id: uuid.UUID
    dataset_id: uuid.UUID
    created_by_id: uuid.UUID | None
    title: str
    chart_type: str
    config: dict[str, Any]
    created_at: datetime
    updated_at: datetime

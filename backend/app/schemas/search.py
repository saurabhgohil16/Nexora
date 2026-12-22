from datetime import datetime
from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict, Field


SearchResourceType = Literal[
    "module",
    "workspace",
    "dataset",
    "pipeline",
    "report",
    "ml_model",
    "notification",
    "academy",
    "docs",
]


class SearchResultItem(BaseModel):
    id: str
    type: SearchResourceType
    title: str
    description: str
    destination: str
    workspace_id: uuid.UUID | None = None
    workspace_name: str | None = None
    matched_reason: str | None = None
    score: float
    updated_at: datetime | None = None


class SearchResponse(BaseModel):
    query: str
    detected_intent: str | None = None
    expanded_terms: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    results: list[SearchResultItem]
    counts_by_type: dict[str, int]
    total: int
    page: int
    page_size: int


class SearchHistoryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    query: str
    category: str | None = None
    selected_resource_type: str | None = None
    selected_resource_id: str | None = None
    created_at: datetime


class RecordSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=200)
    category: str | None = Field(default=None, max_length=40)
    selected_resource_type: str | None = Field(default=None, max_length=40)
    selected_resource_id: str | None = Field(default=None, max_length=120)


class RecommendationItem(BaseModel):
    id: str
    category: Literal["next_step", "recent_resource", "academy", "module"]
    title: str
    description: str
    destination: str


class RecommendationsResponse(BaseModel):
    recent_searches: list[SearchHistoryItem]
    recommendations: list[RecommendationItem]

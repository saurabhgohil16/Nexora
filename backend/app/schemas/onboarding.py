from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field


class ChecklistItemResponse(BaseModel):
    id: str
    title: str
    description: str
    route: str
    completed: bool
    optional: bool = False


class OnboardingProgressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    welcome_completed: bool
    welcome_skipped: bool
    completed_tours: list[str]
    tour_progress: dict[str, int]
    checklist_dismissed: bool
    last_academy_slug: str | None
    last_updated_at: datetime


class OnboardingStatusResponse(BaseModel):
    progress: OnboardingProgressResponse
    checklist: list[ChecklistItemResponse]
    completed_count: int
    total_count: int


class OnboardingProgressUpdateRequest(BaseModel):
    welcome_completed: bool | None = None
    welcome_skipped: bool | None = None
    complete_tour_id: str | None = Field(default=None, max_length=64)
    tour_step_update: dict[str, int] | None = None
    checklist_dismissed: bool | None = None
    last_academy_slug: str | None = Field(default=None, max_length=120)
    workspace_id: uuid.UUID | None = None

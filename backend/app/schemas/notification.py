from datetime import datetime
from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict

from app.models.notification import NotificationCategory


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    workspace_id: uuid.UUID | None
    category: NotificationCategory
    title: str
    message: str
    resource_type: str | None
    resource_id: str | None
    is_read: bool
    read_at: datetime | None
    created_at: datetime


class NotificationListResponse(BaseModel):
    items: list[NotificationResponse]
    total: int
    unread_count: int
    page: int
    page_size: int
    total_pages: int


class UnreadCountResponse(BaseModel):
    unread_count: int


class NotificationDestinationResponse(BaseModel):
    valid: bool
    destination_path: str
    reason: str | None = None


class NotificationPreferenceResponse(BaseModel):
    enabled_categories: dict[str, bool]


class NotificationPreferenceUpdateRequest(BaseModel):
    enabled_categories: dict[str, bool]


NotificationFilterStatus = Literal["all", "unread", "read"]

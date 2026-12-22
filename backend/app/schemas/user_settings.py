from datetime import datetime
from typing import Literal
import uuid

from pydantic import BaseModel, Field

from app.schemas.workspace import WorkspaceMemberResponse, WorkspaceResponse


class UserPreferences(BaseModel):
    theme: Literal["light"] = "light"
    default_workspace_id: uuid.UUID | None = None
    compact_dashboard: bool = False
    default_landing_route: Literal[
        "/app", "/app/datasets", "/app/eda", "/app/pipelines"
    ] = "/app"


class UserPreferencesUpdateRequest(BaseModel):
    theme: Literal["light"] | None = None
    default_workspace_id: uuid.UUID | None = None
    clear_default_workspace: bool = False
    compact_dashboard: bool | None = None
    default_landing_route: (
        Literal["/app", "/app/datasets", "/app/eda", "/app/pipelines"] | None
    ) = None


class ActiveSessionResponse(BaseModel):
    family_id: uuid.UUID
    created_at: datetime
    expires_at: datetime


class SessionsListResponse(BaseModel):
    active_session_count: int
    sessions: list[ActiveSessionResponse]


class DeleteAccountRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)


class WorkspaceSettingsResponse(BaseModel):
    workspace: WorkspaceResponse
    members: list[WorkspaceMemberResponse]
    can_edit: bool
    can_delete: bool


class WorkspaceSettingsUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=500)

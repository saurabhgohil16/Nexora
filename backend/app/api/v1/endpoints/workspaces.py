import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.user_settings import (
    WorkspaceSettingsResponse,
    WorkspaceSettingsUpdateRequest,
)
from app.schemas.workspace import (
    WorkspaceCreateRequest,
    WorkspaceMemberAddRequest,
    WorkspaceMemberResponse,
    WorkspaceMemberUpdateRequest,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])


@router.get(
    "",
    response_model=list[WorkspaceResponse],
    summary="List workspaces accessible to the current user",
)
def list_workspaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkspaceResponse]:
    return WorkspaceService(db).list_workspaces(current_user)


@router.post(
    "",
    response_model=WorkspaceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new workspace",
)
def create_workspace(
    payload: WorkspaceCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    return WorkspaceService(db).create_workspace(current_user, payload)


@router.get(
    "/{workspace_id}",
    response_model=WorkspaceResponse,
    summary="Get workspace details",
)
def get_workspace(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    return WorkspaceService(db).get_workspace(current_user, workspace_id)


@router.patch(
    "/{workspace_id}",
    response_model=WorkspaceResponse,
    summary="Update workspace metadata (Owner/Admin)",
)
def update_workspace(
    workspace_id: uuid.UUID,
    payload: WorkspaceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    return WorkspaceService(db).update_workspace(current_user, workspace_id, payload)


@router.get(
    "/{workspace_id}/settings",
    response_model=WorkspaceSettingsResponse,
    summary="Get workspace settings and members",
)
def get_workspace_settings(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceSettingsResponse:
    return WorkspaceService(db).get_workspace_settings(current_user, workspace_id)


@router.patch(
    "/{workspace_id}/settings",
    response_model=WorkspaceSettingsResponse,
    summary="Update workspace settings (Owner/Admin)",
)
def update_workspace_settings(
    workspace_id: uuid.UUID,
    payload: WorkspaceSettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceSettingsResponse:
    return WorkspaceService(db).update_workspace_settings(
        current_user, workspace_id, payload
    )


@router.delete(
    "/{workspace_id}",
    response_model=MessageResponse,
    summary="Delete a workspace (Owner only)",
)
def delete_workspace(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    WorkspaceService(db).delete_workspace(current_user, workspace_id)
    return MessageResponse(message="Workspace deleted permanently")


@router.get(
    "/{workspace_id}/members",
    response_model=list[WorkspaceMemberResponse],
    summary="List workspace members",
)
def list_workspace_members(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkspaceMemberResponse]:
    return WorkspaceService(db).list_members(current_user, workspace_id)


@router.post(
    "/{workspace_id}/members",
    response_model=WorkspaceMemberResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a user to a workspace (Owner/Admin)",
)
def add_workspace_member(
    workspace_id: uuid.UUID,
    payload: WorkspaceMemberAddRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceMemberResponse:
    return WorkspaceService(db).add_member(current_user, workspace_id, payload)


@router.patch(
    "/{workspace_id}/members/{member_id}",
    response_model=WorkspaceMemberResponse,
    summary="Update a workspace member role (Owner/Admin)",
)
def update_workspace_member(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    payload: WorkspaceMemberUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceMemberResponse:
    return WorkspaceService(db).update_member_role(
        current_user, workspace_id, member_id, payload
    )


@router.delete(
    "/{workspace_id}/members/{member_id}",
    response_model=MessageResponse,
    summary="Remove a member from a workspace (Owner/Admin)",
)
def remove_workspace_member(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    WorkspaceService(db).remove_member(current_user, workspace_id, member_id)
    return MessageResponse(message="Member removed from workspace")

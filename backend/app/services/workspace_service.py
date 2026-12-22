import re
import secrets
import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.notification import NotificationCategory
from app.models.workspace import ROLE_RANK, Workspace, WorkspaceRole
from app.repositories.user_repository import UserRepository
from app.repositories.workspace_repository import WorkspaceRepository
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
from app.services.notification_service import emit_notification


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "workspace"


class WorkspaceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = WorkspaceRepository(db)
        self.user_repo = UserRepository(db)

    def _unique_slug(self, name: str) -> str:
        base = _slugify(name)
        candidate = base
        if not self.repo.get_by_slug(candidate):
            return candidate
        return f"{base}-{secrets.token_hex(3)}"

    @staticmethod
    def _to_response(workspace: Workspace, role: WorkspaceRole) -> WorkspaceResponse:
        return WorkspaceResponse(
            id=workspace.id,
            name=workspace.name,
            slug=workspace.slug,
            description=workspace.description,
            owner_id=workspace.owner_id,
            role=role,
            created_at=workspace.created_at,
            updated_at=workspace.updated_at,
        )

    def require_member(
        self,
        *,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        min_role: WorkspaceRole = WorkspaceRole.VIEWER,
    ) -> tuple[Workspace, WorkspaceRole]:
        workspace = self.repo.get(workspace_id)
        if not workspace:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace not found",
            )
        membership = self.repo.get_membership(workspace_id, user_id)
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this workspace",
            )
        if ROLE_RANK[membership.role] < ROLE_RANK[min_role]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient workspace permissions",
            )
        return workspace, membership.role

    def list_workspaces(self, user: User) -> list[WorkspaceResponse]:
        rows = self.repo.list_for_user(user.id)
        return [self._to_response(ws, role) for ws, role in rows]

    def create_workspace(
        self, user: User, payload: WorkspaceCreateRequest
    ) -> WorkspaceResponse:
        slug = self._unique_slug(payload.name)
        workspace = self.repo.create_workspace(
            name=payload.name,
            slug=slug,
            description=payload.description,
            owner_id=user.id,
        )
        self.db.commit()
        self.db.refresh(workspace)
        emit_notification(
            self.db,
            user_id=user.id,
            workspace_id=workspace.id,
            category=NotificationCategory.WORKSPACE_EVENT,
            title="Workspace created",
            message=f"Created workspace '{workspace.name}'.",
            resource_type="workspace",
            resource_id=str(workspace.id),
        )
        return self._to_response(workspace, WorkspaceRole.OWNER)

    def create_default_workspace(self, user: User) -> Workspace:
        name = f"{user.full_name.split()[0]}'s Workspace"
        slug = self._unique_slug(name)
        return self.repo.create_workspace(
            name=name,
            slug=slug,
            description="Default personal analytics workspace",
            owner_id=user.id,
        )

    def get_workspace(
        self, user: User, workspace_id: uuid.UUID
    ) -> WorkspaceResponse:
        workspace, role = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        return self._to_response(workspace, role)

    def update_workspace(
        self,
        user: User,
        workspace_id: uuid.UUID,
        payload: WorkspaceUpdateRequest,
    ) -> WorkspaceResponse:
        workspace, role = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.ADMIN,
        )
        if payload.name is not None:
            workspace.name = payload.name.strip()
        if payload.description is not None:
            workspace.description = payload.description.strip() or None
        self.db.commit()
        self.db.refresh(workspace)
        return self._to_response(workspace, role)

    def get_workspace_settings(
        self, user: User, workspace_id: uuid.UUID
    ) -> WorkspaceSettingsResponse:
        workspace, role = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        members = self.list_members(user, workspace_id)
        return WorkspaceSettingsResponse(
            workspace=self._to_response(workspace, role),
            members=members,
            can_edit=ROLE_RANK[role] >= ROLE_RANK[WorkspaceRole.ADMIN],
            can_delete=role == WorkspaceRole.OWNER,
        )

    def update_workspace_settings(
        self,
        user: User,
        workspace_id: uuid.UUID,
        payload: WorkspaceSettingsUpdateRequest,
    ) -> WorkspaceSettingsResponse:
        self.update_workspace(
            user,
            workspace_id,
            WorkspaceUpdateRequest(name=payload.name, description=payload.description),
        )
        return self.get_workspace_settings(user, workspace_id)

    def delete_workspace(self, user: User, workspace_id: uuid.UUID) -> None:
        workspace, _ = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.OWNER,
        )
        self.db.delete(workspace)
        self.db.commit()

    def list_members(
        self, user: User, workspace_id: uuid.UUID
    ) -> list[WorkspaceMemberResponse]:
        self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        members = self.repo.list_members(workspace_id)
        return [
            WorkspaceMemberResponse(
                id=m.id,
                user_id=m.user_id,
                email=m.user.email,
                full_name=m.user.full_name,
                job_title=m.user.job_title,
                role=m.role,
                joined_at=m.created_at,
            )
            for m in members
        ]

    def add_member(
        self,
        user: User,
        workspace_id: uuid.UUID,
        payload: WorkspaceMemberAddRequest,
    ) -> WorkspaceMemberResponse:
        _, actor_role = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.ADMIN,
        )
        if payload.role == WorkspaceRole.OWNER and actor_role != WorkspaceRole.OWNER:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only workspace owners can assign owner role",
            )
        target_user = self.user_repo.get_by_email(payload.email)
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User with that email was not found",
            )
        existing = self.repo.get_membership(workspace_id, target_user.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already a member of this workspace",
            )
        membership = self.repo.add_membership(
            workspace_id=workspace_id,
            user_id=target_user.id,
            role=payload.role,
        )
        self.db.commit()
        self.db.refresh(membership)
        emit_notification(
            self.db,
            user_id=target_user.id,
            workspace_id=workspace_id,
            category=NotificationCategory.WORKSPACE_EVENT,
            title="Added to workspace",
            message=f"You were added to a workspace with role '{payload.role.value}'.",
            resource_type="workspace",
            resource_id=str(workspace_id),
        )
        return WorkspaceMemberResponse(
            id=membership.id,
            user_id=target_user.id,
            email=target_user.email,
            full_name=target_user.full_name,
            job_title=target_user.job_title,
            role=membership.role,
            joined_at=membership.created_at,
        )

    def update_member_role(
        self,
        user: User,
        workspace_id: uuid.UUID,
        member_id: uuid.UUID,
        payload: WorkspaceMemberUpdateRequest,
    ) -> WorkspaceMemberResponse:
        workspace, actor_role = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.ADMIN,
        )
        membership = self.repo.get_membership_by_id(workspace_id, member_id)
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace member not found",
            )
        if membership.user_id == workspace.owner_id and payload.role != WorkspaceRole.OWNER:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot demote the workspace owner",
            )
        if payload.role == WorkspaceRole.OWNER and actor_role != WorkspaceRole.OWNER:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only workspace owners can assign owner role",
            )
        membership.role = payload.role
        self.db.commit()
        self.db.refresh(membership)
        emit_notification(
            self.db,
            user_id=membership.user_id,
            workspace_id=workspace_id,
            category=NotificationCategory.WORKSPACE_EVENT,
            title="Workspace role updated",
            message=f"Your workspace role was updated to '{payload.role.value}'.",
            resource_type="workspace",
            resource_id=str(workspace_id),
        )
        return WorkspaceMemberResponse(
            id=membership.id,
            user_id=membership.user_id,
            email=membership.user.email,
            full_name=membership.user.full_name,
            job_title=membership.user.job_title,
            role=membership.role,
            joined_at=membership.created_at,
        )

    def remove_member(
        self,
        user: User,
        workspace_id: uuid.UUID,
        member_id: uuid.UUID,
    ) -> None:
        workspace, _ = self.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.ADMIN,
        )
        membership = self.repo.get_membership_by_id(workspace_id, member_id)
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace member not found",
            )
        if membership.user_id == workspace.owner_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot remove the workspace owner",
            )
        self.db.delete(membership)
        self.db.commit()

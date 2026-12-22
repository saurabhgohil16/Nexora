import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.workspace import Workspace, WorkspaceMembership, WorkspaceRole
from app.repositories.base import BaseRepository


class WorkspaceRepository(BaseRepository[Workspace]):
    def __init__(self, db: Session) -> None:
        super().__init__(Workspace, db)

    def get_by_slug(self, slug: str) -> Workspace | None:
        stmt = select(Workspace).where(Workspace.slug == slug)
        return self.db.scalar(stmt)

    def list_for_user(
        self, user_id: uuid.UUID
    ) -> list[tuple[Workspace, WorkspaceRole]]:
        stmt = (
            select(Workspace, WorkspaceMembership.role)
            .join(
                WorkspaceMembership,
                WorkspaceMembership.workspace_id == Workspace.id,
            )
            .where(WorkspaceMembership.user_id == user_id)
            .order_by(Workspace.created_at.asc())
        )
        return list(self.db.execute(stmt).all())

    def get_membership(
        self, workspace_id: uuid.UUID, user_id: uuid.UUID
    ) -> WorkspaceMembership | None:
        stmt = select(WorkspaceMembership).where(
            WorkspaceMembership.workspace_id == workspace_id,
            WorkspaceMembership.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def get_membership_by_id(
        self, workspace_id: uuid.UUID, member_id: uuid.UUID
    ) -> WorkspaceMembership | None:
        stmt = (
            select(WorkspaceMembership)
            .options(joinedload(WorkspaceMembership.user))
            .where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.id == member_id,
            )
        )
        return self.db.scalar(stmt)

    def list_members(self, workspace_id: uuid.UUID) -> list[WorkspaceMembership]:
        stmt = (
            select(WorkspaceMembership)
            .options(joinedload(WorkspaceMembership.user))
            .where(WorkspaceMembership.workspace_id == workspace_id)
            .order_by(WorkspaceMembership.created_at.asc())
        )
        return list(self.db.scalars(stmt).all())

    def create_workspace(
        self,
        *,
        name: str,
        slug: str,
        description: str | None,
        owner_id: uuid.UUID,
    ) -> Workspace:
        workspace = Workspace(
            name=name.strip(),
            slug=slug,
            description=description.strip() if description else None,
            owner_id=owner_id,
        )
        self.db.add(workspace)
        self.db.flush()

        membership = WorkspaceMembership(
            workspace_id=workspace.id,
            user_id=owner_id,
            role=WorkspaceRole.OWNER,
        )
        self.db.add(membership)
        self.db.flush()
        return workspace

    def add_membership(
        self,
        *,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        role: WorkspaceRole,
    ) -> WorkspaceMembership:
        membership = WorkspaceMembership(
            workspace_id=workspace_id,
            user_id=user_id,
            role=role,
        )
        self.db.add(membership)
        self.db.flush()
        return membership

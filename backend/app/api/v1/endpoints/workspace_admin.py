from datetime import datetime, timedelta, timezone
from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import generate_opaque_token, hash_token
from app.models.activity_report import WorkspaceActivity
from app.models.admin import AdminAuditLog
from app.models.dataset import Dataset
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMembership, WorkspaceRole
from app.models.workspace_invitation import WorkspaceInvitation

router = APIRouter(prefix="/workspace-admin", tags=["Workspace Admin"])

_ADMIN_MEMBERSHIP_ROLES = {WorkspaceRole.ADMIN, WorkspaceRole.OWNER}


def _managed_workspace_ids(db: Session, user: User) -> list[uuid.UUID]:
    """Return ONLY workspace IDs where the user is an OWNER or ADMIN member."""
    owned = set(
        db.scalars(select(Workspace.id).where(Workspace.owner_id == user.id)).all()
    )
    managed = set(
        db.scalars(
            select(WorkspaceMembership.workspace_id).where(
                WorkspaceMembership.user_id == user.id,
                WorkspaceMembership.role.in_(list(_ADMIN_MEMBERSHIP_ROLES)),
            )
        ).all()
    )
    return list(owned | managed)


def _require_workspace_admin(
    db: Session, user: User, workspace_id: uuid.UUID
) -> Workspace:
    """Strictly enforce membership-level admin/owner access on a workspace."""
    ws = db.get(Workspace, workspace_id)
    if not ws:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found"
        )
    if ws.owner_id == user.id:
        return ws
    membership = db.scalar(
        select(WorkspaceMembership).where(
            WorkspaceMembership.workspace_id == workspace_id,
            WorkspaceMembership.user_id == user.id,
        )
    )
    if not membership or membership.role not in _ADMIN_MEMBERSHIP_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Workspace admin privileges required for this workspace",
        )
    return ws


def _audit(
    db: Session,
    *,
    actor: User,
    workspace_id: uuid.UUID,
    action: str,
    target_type: str,
    target_id: str | None,
    description: str,
    ip_address: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    payload = dict(details or {})
    payload["workspace_id"] = str(workspace_id)
    db.add(
        AdminAuditLog(
            actor_user_id=actor.id,
            actor_email=actor.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            outcome="success",
            ip_address=ip_address,
            details=payload,
        )
    )
    db.add(
        WorkspaceActivity(
            workspace_id=workspace_id,
            user_id=actor.id,
            user_name=actor.full_name,
            action_type=action,
            description=description,
            entity_id=target_id,
        )
    )


class InviteMemberRequest(BaseModel):
    email: EmailStr
    role: str = Field(default="viewer", pattern="^(viewer|editor|admin)$")
    expires_in_days: int = Field(default=7, ge=1, le=30)


class UpdateMemberRoleRequest(BaseModel):
    role: str = Field(..., pattern="^(viewer|editor|admin)$")


class UpdateWorkspaceSettingsRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)


@router.get("/workspaces")
def list_managed_workspaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    ids = _managed_workspace_ids(db, current_user)
    if not ids:
        return []
    rows = list(
        db.scalars(
            select(Workspace)
            .where(Workspace.id.in_(ids))
            .order_by(Workspace.created_at.desc())
        ).all()
    )
    result = []
    for ws in rows:
        my_role = "owner" if ws.owner_id == current_user.id else "admin"
        member_count = (
            db.scalar(
                select(func.count(WorkspaceMembership.id)).where(
                    WorkspaceMembership.workspace_id == ws.id
                )
            )
            or 0
        )
        dataset_count = (
            db.scalar(
                select(func.count(Dataset.id)).where(Dataset.workspace_id == ws.id)
            )
            or 0
        )
        pending_invites = (
            db.scalar(
                select(func.count(WorkspaceInvitation.id)).where(
                    WorkspaceInvitation.workspace_id == ws.id,
                    WorkspaceInvitation.status == "pending",
                )
            )
            or 0
        )
        storage_bytes = (
            db.scalar(
                select(func.coalesce(func.sum(Dataset.file_size_bytes), 0)).where(
                    Dataset.workspace_id == ws.id
                )
            )
            or 0
        )
        result.append(
            {
                "id": str(ws.id),
                "name": ws.name,
                "slug": ws.slug,
                "description": ws.description,
                "my_role": my_role,
                "member_count": int(member_count),
                "dataset_count": int(dataset_count),
                "pending_invitations": int(pending_invites),
                "storage_bytes": int(storage_bytes),
                "created_at": ws.created_at.isoformat() if ws.created_at else None,
            }
        )
    return result


@router.get("/overview")
def workspace_admin_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ids = _managed_workspace_ids(db, current_user)
    if not ids:
        return {
            "metrics": {
                "managed_workspaces": 0,
                "total_members": 0,
                "pending_invitations": 0,
                "total_datasets": 0,
                "storage_bytes": 0,
            },
            "recent_activity": [],
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }

    total_members = (
        db.scalar(
            select(func.count(WorkspaceMembership.id)).where(
                WorkspaceMembership.workspace_id.in_(ids)
            )
        )
        or 0
    )
    pending_invitations = (
        db.scalar(
            select(func.count(WorkspaceInvitation.id)).where(
                WorkspaceInvitation.workspace_id.in_(ids),
                WorkspaceInvitation.status == "pending",
            )
        )
        or 0
    )
    total_datasets = (
        db.scalar(
            select(func.count(Dataset.id)).where(Dataset.workspace_id.in_(ids))
        )
        or 0
    )
    storage_bytes = (
        db.scalar(
            select(func.coalesce(func.sum(Dataset.file_size_bytes), 0)).where(
                Dataset.workspace_id.in_(ids)
            )
        )
        or 0
    )
    activities = list(
        db.scalars(
            select(WorkspaceActivity)
            .where(WorkspaceActivity.workspace_id.in_(ids))
            .order_by(WorkspaceActivity.created_at.desc())
            .limit(10)
        ).all()
    )
    return {
        "metrics": {
            "managed_workspaces": len(ids),
            "total_members": int(total_members),
            "pending_invitations": int(pending_invitations),
            "total_datasets": int(total_datasets),
            "storage_bytes": int(storage_bytes),
        },
        "recent_activity": [
            {
                "id": str(a.id),
                "workspace_id": str(a.workspace_id),
                "user_name": a.user_name,
                "action_type": a.action_type,
                "description": a.description,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in activities
        ],
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/workspaces/{workspace_id}/members")
def list_workspace_members(
    workspace_id: uuid.UUID,
    search: str | None = Query(default=None),
    role: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_workspace_admin(db, current_user, workspace_id)
    stmt = (
        select(WorkspaceMembership, User)
        .join(User, User.id == WorkspaceMembership.user_id)
        .where(WorkspaceMembership.workspace_id == workspace_id)
    )
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(like), User.full_name.ilike(like)))
    if role:
        stmt = stmt.where(WorkspaceMembership.role == WorkspaceRole(role.lower()))

    rows = db.execute(stmt.order_by(WorkspaceMembership.created_at.desc())).all()
    return [
        {
            "id": str(m.id),
            "user_id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "role": m.role.value,
            "is_active": u.is_active,
            "joined_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m, u in rows
    ]


@router.patch("/workspaces/{workspace_id}/members/{member_id}")
def update_workspace_member_role(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    payload: UpdateMemberRoleRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _require_workspace_admin(db, current_user, workspace_id)
    membership = db.get(WorkspaceMembership, member_id)
    if not membership or membership.workspace_id != workspace_id:
        raise HTTPException(status_code=404, detail="Workspace member not found")
    if membership.role == WorkspaceRole.OWNER:
        raise HTTPException(
            status_code=403, detail="Workspace owner role cannot be modified."
        )
    target_user = db.get(User, membership.user_id)
    if target_user and (target_user.system_role or "").upper() == "SUPER_ADMIN":
        raise HTTPException(
            status_code=403, detail="Super Admin membership is protected."
        )

    old_role = membership.role.value
    membership.role = WorkspaceRole(payload.role)
    _audit(
        db,
        actor=current_user,
        workspace_id=workspace_id,
        action="member_role_updated",
        target_type="membership",
        target_id=str(membership.id),
        description=f"Changed {target_user.email if target_user else 'member'} role from {old_role} to {payload.role}",
        ip_address=request.client.host if request.client else "unknown",
        details={"from": old_role, "to": payload.role},
    )
    db.commit()
    return {"id": str(membership.id), "role": membership.role.value}


@router.delete("/workspaces/{workspace_id}/members/{member_id}")
def remove_workspace_member(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    _require_workspace_admin(db, current_user, workspace_id)
    membership = db.get(WorkspaceMembership, member_id)
    if not membership or membership.workspace_id != workspace_id:
        raise HTTPException(status_code=404, detail="Workspace member not found")
    if membership.role == WorkspaceRole.OWNER:
        raise HTTPException(
            status_code=403, detail="Cannot remove the workspace owner."
        )
    target_user = db.get(User, membership.user_id)
    if target_user and (target_user.system_role or "").upper() == "SUPER_ADMIN":
        raise HTTPException(
            status_code=403, detail="Cannot remove a Super Admin from workspace."
        )
    email = target_user.email if target_user else str(membership.user_id)
    db.delete(membership)
    _audit(
        db,
        actor=current_user,
        workspace_id=workspace_id,
        action="member_removed",
        target_type="membership",
        target_id=str(member_id),
        description=f"Removed {email} from workspace",
        ip_address=request.client.host if request.client else "unknown",
    )
    db.commit()
    return {"status": "removed"}


@router.get("/workspaces/{workspace_id}/invitations")
def list_workspace_invitations(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_workspace_admin(db, current_user, workspace_id)
    now = datetime.now(timezone.utc)
    rows = list(
        db.scalars(
            select(WorkspaceInvitation)
            .where(WorkspaceInvitation.workspace_id == workspace_id)
            .order_by(WorkspaceInvitation.created_at.desc())
        ).all()
    )
    out = []
    for inv in rows:
        exp = inv.expires_at if inv.expires_at.tzinfo else inv.expires_at.replace(tzinfo=timezone.utc)
        eff_status = "expired" if inv.status == "pending" and exp <= now else inv.status
        out.append(
            {
                "id": str(inv.id),
                "email": inv.email,
                "role": inv.role,
                "status": eff_status,
                "expires_at": inv.expires_at.isoformat() if inv.expires_at else None,
                "created_at": inv.created_at.isoformat() if inv.created_at else None,
            }
        )
    return out


@router.post(
    "/workspaces/{workspace_id}/invitations",
    status_code=status.HTTP_201_CREATED,
)
def invite_workspace_member(
    workspace_id: uuid.UUID,
    payload: InviteMemberRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _require_workspace_admin(db, current_user, workspace_id)
    email = payload.email.strip().lower()

    # Check if user is already a member
    existing_user = db.scalar(select(User).where(User.email == email))
    if existing_user:
        already = db.scalar(
            select(WorkspaceMembership).where(
                WorkspaceMembership.workspace_id == workspace_id,
                WorkspaceMembership.user_id == existing_user.id,
            )
        )
        if already:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This user is already a member of this workspace.",
            )

    raw_token = generate_opaque_token()
    inv = WorkspaceInvitation(
        workspace_id=workspace_id,
        email=email,
        role=payload.role,
        token_hash=hash_token(raw_token),
        invited_by_id=current_user.id,
        status="pending",
        expires_at=datetime.now(timezone.utc) + timedelta(days=payload.expires_in_days),
    )
    db.add(inv)
    db.flush()
    _audit(
        db,
        actor=current_user,
        workspace_id=workspace_id,
        action="member_invited",
        target_type="invitation",
        target_id=str(inv.id),
        description=f"Invited {email} as {payload.role}",
        ip_address=request.client.host if request.client else "unknown",
        details={"email": email, "role": payload.role},
    )
    db.commit()
    return {
        "id": str(inv.id),
        "email": inv.email,
        "role": inv.role,
        "status": inv.status,
        "expires_at": inv.expires_at.isoformat(),
    }


@router.delete("/workspaces/{workspace_id}/invitations/{invitation_id}")
def revoke_workspace_invitation(
    workspace_id: uuid.UUID,
    invitation_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    _require_workspace_admin(db, current_user, workspace_id)
    inv = db.get(WorkspaceInvitation, invitation_id)
    if not inv or inv.workspace_id != workspace_id:
        raise HTTPException(status_code=404, detail="Invitation not found")
    inv.status = "revoked"
    _audit(
        db,
        actor=current_user,
        workspace_id=workspace_id,
        action="invitation_revoked",
        target_type="invitation",
        target_id=str(inv.id),
        description=f"Revoked invitation for {inv.email}",
        ip_address=request.client.host if request.client else "unknown",
    )
    db.commit()
    return {"status": "revoked"}


@router.get("/workspaces/{workspace_id}/datasets")
def list_workspace_datasets(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_workspace_admin(db, current_user, workspace_id)
    rows = list(
        db.scalars(
            select(Dataset)
            .where(Dataset.workspace_id == workspace_id)
            .order_by(Dataset.created_at.desc())
        ).all()
    )
    return [
        {
            "id": str(d.id),
            "name": d.name,
            "file_format": d.file_format,
            "file_size_bytes": d.file_size_bytes,
            "row_count": d.row_count,
            "column_count": d.column_count,
            "status": d.status.value,
            "current_version": d.current_version,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        }
        for d in rows
    ]


@router.get("/workspaces/{workspace_id}/activity")
def list_workspace_activity(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_workspace_admin(db, current_user, workspace_id)
    rows = list(
        db.scalars(
            select(WorkspaceActivity)
            .where(WorkspaceActivity.workspace_id == workspace_id)
            .order_by(WorkspaceActivity.created_at.desc())
            .limit(50)
        ).all()
    )
    return [
        {
            "id": str(a.id),
            "user_name": a.user_name,
            "action_type": a.action_type,
            "description": a.description,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in rows
    ]


@router.get("/workspaces/{workspace_id}/audit-logs")
def list_workspace_audit_logs(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_workspace_admin(db, current_user, workspace_id)
    rows = list(
        db.scalars(
            select(AdminAuditLog)
            .order_by(AdminAuditLog.created_at.desc())
            .limit(200)
        ).all()
    )
    ws_str = str(workspace_id)
    scoped = [
        r for r in rows if (r.details or {}).get("workspace_id") == ws_str
    ]
    return [
        {
            "id": str(r.id),
            "actor_email": r.actor_email,
            "action": r.action,
            "target_type": r.target_type,
            "outcome": r.outcome,
            "ip_address": r.ip_address,
            "details": r.details,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in scoped
    ]


@router.get("/workspaces/{workspace_id}/settings")
def get_workspace_settings(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ws = _require_workspace_admin(db, current_user, workspace_id)
    return {
        "id": str(ws.id),
        "name": ws.name,
        "slug": ws.slug,
        "description": ws.description,
    }


@router.patch("/workspaces/{workspace_id}/settings")
def update_workspace_settings(
    workspace_id: uuid.UUID,
    payload: UpdateWorkspaceSettingsRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ws = _require_workspace_admin(db, current_user, workspace_id)
    if payload.name is not None:
        ws.name = payload.name.strip()
    if payload.description is not None:
        ws.description = payload.description.strip() or None
    _audit(
        db,
        actor=current_user,
        workspace_id=workspace_id,
        action="workspace_settings_updated",
        target_type="workspace",
        target_id=str(ws.id),
        description=f"Updated workspace settings for {ws.name}",
        ip_address=request.client.host if request.client else "unknown",
    )
    db.commit()
    return {
        "id": str(ws.id),
        "name": ws.name,
        "slug": ws.slug,
        "description": ws.description,
    }

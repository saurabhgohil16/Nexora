from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
import time
from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import ADMIN_ROLES, require_admin, require_super_admin
from app.core.config import settings
from app.core.database import check_db_connection, get_db
from app.core.redis import check_redis_connection, get_redis
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_token,
    verify_password,
)
from app.models.activity_report import GeneratedReport
from app.models.admin import AdminAuditLog, PlatformConfig
from app.models.auth import RefreshToken
from app.models.dataset import Dataset, DatasetVersion
from app.models.ml_model import MLModel
from app.models.pipeline import PipelineExecution, PipelineExecutionStatus, PipelineWorkflow
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMembership

router = APIRouter(prefix="/admin", tags=["Admin Panel"])

# Shared Redis login rate limiter (falls back to in-memory only if Redis unavailable)
_LOGIN_ATTEMPTS: dict[str, list[float]] = defaultdict(list)
_RATE_WINDOW_SEC = 300
_RATE_MAX_ATTEMPTS = 10


def _check_rate_limit(ip: str) -> None:
    key = f"rl:admin_login:{ip}"
    try:
        r = get_redis()
        if r is not None:
            current = r.get(key)
            if current is not None and int(current) >= _RATE_MAX_ATTEMPTS:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many failed login attempts. Please wait a few minutes and try again.",
                )
            return
    except HTTPException:
        raise
    except Exception:
        pass
    now = time.monotonic()
    window = [t for t in _LOGIN_ATTEMPTS[ip] if now - t < _RATE_WINDOW_SEC]
    _LOGIN_ATTEMPTS[ip] = window
    if len(window) >= _RATE_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please wait a few minutes and try again.",
        )


def _record_failed_attempt(ip: str) -> None:
    key = f"rl:admin_login:{ip}"
    try:
        r = get_redis()
        if r is not None:
            count = r.incr(key)
            if count == 1:
                r.expire(key, _RATE_WINDOW_SEC)
            return
    except Exception:
        pass
    _LOGIN_ATTEMPTS[ip].append(time.monotonic())


def _clear_failed_attempts(ip: str) -> None:
    try:
        r = get_redis()
        if r is not None:
            r.delete(f"rl:admin_login:{ip}")
    except Exception:
        pass
    _LOGIN_ATTEMPTS.pop(ip, None)


def _record_audit(
    db: Session,
    *,
    actor: User | None,
    actor_email: str | None,
    action: str,
    target_type: str | None = None,
    target_id: str | None = None,
    outcome: str = "success",
    ip_address: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    db.add(
        AdminAuditLog(
            actor_user_id=actor.id if actor else None,
            actor_email=actor.email if actor else actor_email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            outcome=outcome,
            ip_address=ip_address,
            details=details or {},
        )
    )


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=256)


class AdminUserStatusRequest(BaseModel):
    is_active: bool


class AdminUserRoleRequest(BaseModel):
    system_role: str = Field(..., pattern="^(USER|ADMIN|SUPER_ADMIN)$")


class PlatformConfigUpdateRequest(BaseModel):
    value: dict[str, Any]
    description: str | None = None


@router.post("/login")
def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip)

    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.hashed_password):
        _record_failed_attempt(client_ip)
        _record_audit(
            db,
            actor=None,
            actor_email=email,
            action="admin_login_failed",
            target_type="user",
            target_id=str(user.id) if user else None,
            outcome="failure",
            ip_address=client_ip,
            details={"reason": "invalid_credentials"},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator credentials",
        )

    if not user.is_active:
        _record_audit(
            db,
            actor=user,
            actor_email=email,
            action="admin_login_failed",
            target_type="user",
            target_id=str(user.id),
            outcome="failure",
            ip_address=client_ip,
            details={"reason": "account_inactive"},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is inactive",
        )

    if (user.system_role or "USER").upper() not in ADMIN_ROLES:
        _record_failed_attempt(client_ip)
        _record_audit(
            db,
            actor=user,
            actor_email=email,
            action="admin_login_denied",
            target_type="user",
            target_id=str(user.id),
            outcome="denied",
            ip_address=client_ip,
            details={"reason": "insufficient_role"},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )

    # Clear attempts on successful auth
    _clear_failed_attempts(client_ip)

    access_token = create_access_token(subject=str(user.id), email=user.email)
    refresh_raw = generate_opaque_token()
    refresh_hash = hash_token(refresh_raw)
    expires_at = datetime.now(timezone.utc) + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=refresh_hash,
            family_id=uuid.uuid4(),
            expires_at=expires_at,
        )
    )
    _record_audit(
        db,
        actor=user,
        actor_email=user.email,
        action="admin_login",
        target_type="user",
        target_id=str(user.id),
        outcome="success",
        ip_address=client_ip,
        details={"system_role": user.system_role},
    )
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_raw,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "job_title": user.job_title,
            "system_role": user.system_role,
            "is_active": user.is_active,
        },
    }


@router.post("/logout")
def admin_logout(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    client_ip = request.client.host if request.client else "unknown"
    db.query(RefreshToken).filter(
        RefreshToken.user_id == admin.id,
        RefreshToken.revoked_at.is_(None),
    ).update({"revoked_at": datetime.now(timezone.utc)})
    _record_audit(
        db,
        actor=admin,
        actor_email=admin.email,
        action="admin_logout",
        target_type="user",
        target_id=str(admin.id),
        outcome="success",
        ip_address=client_ip,
    )
    db.commit()
    return {"status": "logged_out"}


@router.get("/me")
def admin_me(admin: User = Depends(require_admin)) -> dict[str, Any]:
    return {
        "id": str(admin.id),
        "email": admin.email,
        "full_name": admin.full_name,
        "job_title": admin.job_title,
        "system_role": admin.system_role,
        "is_active": admin.is_active,
        "created_at": admin.created_at.isoformat() if admin.created_at else None,
    }


@router.get("/overview")
def admin_overview(
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    total_users = db.scalar(select(func.count(User.id))) or 0
    active_users = (
        db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
    )
    total_workspaces = db.scalar(select(func.count(Workspace.id))) or 0
    total_datasets = db.scalar(select(func.count(Dataset.id))) or 0
    total_versions = db.scalar(select(func.count(DatasetVersion.id))) or 0
    total_pipelines = db.scalar(select(func.count(PipelineWorkflow.id))) or 0
    total_executions = db.scalar(select(func.count(PipelineExecution.id))) or 0
    failed_executions = (
        db.scalar(
            select(func.count(PipelineExecution.id)).where(
                PipelineExecution.status == PipelineExecutionStatus.FAILED
            )
        )
        or 0
    )
    total_reports = db.scalar(select(func.count(GeneratedReport.id))) or 0
    total_models = db.scalar(select(func.count(MLModel.id))) or 0
    total_storage_bytes = (
        db.scalar(select(func.coalesce(func.sum(Dataset.file_size_bytes), 0))) or 0
    )

    pg_ok, pg_detail = check_db_connection()
    redis_ok, redis_detail = check_redis_connection()
    storage_dir = Path(settings.DATASET_STORAGE_DIR)
    storage_ok = storage_dir.exists()

    recent_audits = list(
        db.scalars(
            select(AdminAuditLog)
            .order_by(AdminAuditLog.created_at.desc())
            .limit(8)
        ).all()
    )

    return {
        "metrics": {
            "total_users": int(total_users),
            "active_users": int(active_users),
            "total_workspaces": int(total_workspaces),
            "total_datasets": int(total_datasets),
            "total_dataset_versions": int(total_versions),
            "total_pipelines": int(total_pipelines),
            "total_executions": int(total_executions),
            "failed_executions": int(failed_executions),
            "total_reports": int(total_reports),
            "total_models": int(total_models),
            "total_storage_bytes": int(total_storage_bytes),
        },
        "services": {
            "backend": {"status": "up", "detail": "FastAPI responding"},
            "postgresql": {"status": "up" if pg_ok else "down", "detail": pg_detail},
            "redis": {"status": "up" if redis_ok else "down", "detail": redis_detail},
            "storage": {
                "status": "up" if storage_ok else "unavailable",
                "detail": str(storage_dir) if storage_ok else "Directory not initialized",
            },
        },
        "recent_events": [
            {
                "id": str(a.id),
                "actor_email": a.actor_email,
                "action": a.action,
                "target_type": a.target_type,
                "target_id": a.target_id,
                "outcome": a.outcome,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in recent_audits
        ],
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/users")
def admin_list_users(
    search: str | None = Query(default=None),
    role: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(User)
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(like), User.full_name.ilike(like)))
    if role:
        stmt = stmt.where(User.system_role == role.upper())
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    users = list(
        db.scalars(
            stmt.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )

    items = []
    for u in users:
        ws_count = (
            db.scalar(
                select(func.count(WorkspaceMembership.id)).where(
                    WorkspaceMembership.user_id == u.id
                )
            )
            or 0
        )
        items.append(
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "job_title": u.job_title,
                "system_role": u.system_role,
                "is_active": u.is_active,
                "workspace_count": int(ws_count),
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
        )

    return {"items": items, "total": int(total), "page": page, "page_size": page_size}


@router.patch("/users/{user_id}/status")
def admin_update_user_status(
    user_id: uuid.UUID,
    payload: AdminUserStatusRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == admin.id:
        raise HTTPException(
            status_code=400, detail="You cannot suspend your own account."
        )
    if (target.system_role or "").upper() == "SUPER_ADMIN":
        raise HTTPException(
            status_code=403, detail="Super Admin account is protected."
        )

    target.is_active = payload.is_active
    if not payload.is_active:
        db.query(RefreshToken).filter(
            RefreshToken.user_id == target.id,
            RefreshToken.revoked_at.is_(None),
        ).update({"revoked_at": datetime.now(timezone.utc)})

    client_ip = request.client.host if request.client else "unknown"
    _record_audit(
        db,
        actor=admin,
        actor_email=admin.email,
        action="user_reactivated" if payload.is_active else "user_suspended",
        target_type="user",
        target_id=str(target.id),
        outcome="success",
        ip_address=client_ip,
        details={"email": target.email, "is_active": payload.is_active},
    )
    db.commit()
    return {"id": str(target.id), "is_active": target.is_active}


@router.patch("/users/{user_id}/role")
def admin_update_user_role(
    user_id: uuid.UUID,
    payload: AdminUserRoleRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    prev = (target.system_role or "USER").upper()
    next_role = payload.system_role.upper()

    if prev == "SUPER_ADMIN" and next_role != "SUPER_ADMIN":
        # Safeguard: never allow removing the last active SUPER_ADMIN
        active_sa_count = (
            db.scalar(
                select(func.count(User.id)).where(
                    User.system_role == "SUPER_ADMIN",
                    User.is_active.is_(True),
                )
            )
            or 0
        )
        if active_sa_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot demote the last active Super Admin account.",
            )

    target.system_role = next_role
    # Revoke active refresh tokens so role changes take effect immediately
    db.query(RefreshToken).filter(
        RefreshToken.user_id == target.id,
        RefreshToken.revoked_at.is_(None),
    ).update({"revoked_at": datetime.now(timezone.utc)})

    client_ip = request.client.host if request.client else "unknown"
    _record_audit(
        db,
        actor=admin,
        actor_email=admin.email,
        action="user_role_changed",
        target_type="user",
        target_id=str(target.id),
        outcome="success",
        ip_address=client_ip,
        details={"email": target.email, "from": prev, "to": next_role},
    )
    db.commit()
    return {"id": str(target.id), "system_role": target.system_role}


@router.get("/workspaces")
def admin_list_workspaces(
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(Workspace)
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(Workspace.name.ilike(like))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = list(
        db.scalars(
            stmt.order_by(Workspace.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )

    items = []
    for ws in rows:
        owner = db.get(User, ws.owner_id) if ws.owner_id else None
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
        items.append(
            {
                "id": str(ws.id),
                "name": ws.name,
                "slug": ws.slug,
                "owner_email": owner.email if owner else None,
                "member_count": int(member_count),
                "dataset_count": int(dataset_count),
                "created_at": ws.created_at.isoformat() if ws.created_at else None,
            }
        )
    return {"items": items, "total": int(total), "page": page, "page_size": page_size}


@router.get("/datasets")
def admin_list_datasets(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Metadata-only dataset inventory (never returns private row contents)."""
    total = db.scalar(select(func.count(Dataset.id))) or 0
    rows = list(
        db.scalars(
            select(Dataset)
            .order_by(Dataset.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return {
        "items": [
            {
                "id": str(d.id),
                "name": d.name,
                "workspace_id": str(d.workspace_id),
                "file_format": d.file_format,
                "file_size_bytes": d.file_size_bytes,
                "row_count": d.row_count,
                "column_count": d.column_count,
                "status": d.status.value,
                "current_version": d.current_version,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in rows
        ],
        "total": int(total),
        "page": page,
        "page_size": page_size,
    }


@router.get("/system/health")
def admin_system_health(
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    pg_ok, pg_detail = check_db_connection()
    redis_ok, redis_detail = check_redis_connection()
    storage_dir = Path(settings.DATASET_STORAGE_DIR)
    failed_jobs = (
        db.scalar(
            select(func.count(PipelineExecution.id)).where(
                PipelineExecution.status == PipelineExecutionStatus.FAILED
            )
        )
        or 0
    )
    return {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "environment": settings.ENVIRONMENT,
        "services": {
            "backend": {"status": "up", "detail": "FastAPI healthy"},
            "postgresql": {"status": "up" if pg_ok else "down", "detail": pg_detail},
            "redis": {"status": "up" if redis_ok else "down", "detail": redis_detail},
            "storage": {
                "status": "up" if storage_dir.exists() else "unavailable",
                "detail": str(storage_dir.resolve()),
            },
        },
        "failed_pipeline_jobs": int(failed_jobs),
    }


@router.get("/audit-logs")
def admin_list_audit_logs(
    action: str | None = Query(default=None),
    outcome: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(AdminAuditLog)
    if action:
        stmt = stmt.where(AdminAuditLog.action.ilike(f"%{action.strip()}%"))
    if outcome:
        stmt = stmt.where(AdminAuditLog.outcome == outcome.lower())
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = list(
        db.scalars(
            stmt.order_by(AdminAuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return {
        "items": [
            {
                "id": str(a.id),
                "actor_email": a.actor_email,
                "action": a.action,
                "target_type": a.target_type,
                "target_id": a.target_id,
                "outcome": a.outcome,
                "ip_address": a.ip_address,
                "details": a.details,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in rows
        ],
        "total": int(total),
        "page": page,
        "page_size": page_size,
    }


@router.get("/config")
def admin_list_config(
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    rows = list(db.scalars(select(PlatformConfig).order_by(PlatformConfig.key)).all())
    return [
        {
            "key": r.key,
            "value": r.value,
            "description": r.description,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        }
        for r in rows
    ]


@router.patch("/config/{key}")
def admin_update_config(
    key: str,
    payload: PlatformConfigUpdateRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = db.scalar(select(PlatformConfig).where(PlatformConfig.key == key))
    if row:
        row.value = payload.value
        if payload.description is not None:
            row.description = payload.description
        row.updated_by_id = admin.id
    else:
        row = PlatformConfig(
            key=key,
            value=payload.value,
            description=payload.description,
            updated_by_id=admin.id,
        )
        db.add(row)
    _record_audit(
        db,
        actor=admin,
        actor_email=admin.email,
        action="platform_config_updated",
        target_type="config",
        target_id=key,
        outcome="success",
        ip_address=request.client.host if request.client else "unknown",
        details={"key": key},
    )
    db.commit()
    return {"key": row.key, "value": row.value, "description": row.description}

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.admin_bootstrap import bootstrap_super_admin
from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.models.admin import AdminAuditLog
from app.models.user import User


def _create_user(
    db: Session,
    email: str,
    password: str,
    system_role: str = "USER",
    is_active: bool = True,
) -> User:
    user = User(
        email=email,
        full_name=email.split("@")[0].title(),
        hashed_password=hash_password(password),
        system_role=system_role,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_bootstrap_skips_when_credentials_missing(
    db_session: Session, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "NEXORA_ADMIN_EMAIL", "")
    monkeypatch.setattr(settings, "NEXORA_ADMIN_INITIAL_PASSWORD", "")

    assert bootstrap_super_admin(db_session) is False
    assert db_session.scalars(select(User)).all() == []


def test_bootstrap_is_idempotent_and_preserves_password(
    db_session: Session, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "NEXORA_ADMIN_EMAIL", "admin@example.com")
    monkeypatch.setattr(settings, "NEXORA_ADMIN_INITIAL_PASSWORD", "StrongPass!123")
    monkeypatch.setattr(settings, "NEXORA_ADMIN_NAME", "Primary Admin")

    created = bootstrap_super_admin(db_session)
    assert created is True

    admin = db_session.scalar(select(User).where(User.email == "admin@example.com"))
    assert admin is not None
    assert admin.system_role == "SUPER_ADMIN"
    assert verify_password("StrongPass!123", admin.hashed_password)

    # Repeat bootstrap with a different password must NOT overwrite existing password
    monkeypatch.setattr(settings, "NEXORA_ADMIN_INITIAL_PASSWORD", "DifferentPass!456")
    created_again = bootstrap_super_admin(db_session)
    assert created_again is False

    db_session.refresh(admin)
    assert verify_password("StrongPass!123", admin.hashed_password)
    assert len(db_session.scalars(select(User)).all()) == 1


def test_admin_login_rbac_and_audit(
    client: TestClient, db_session: Session
) -> None:
    super_admin = _create_user(
        db_session, "super@example.com", "SuperSecret!1", system_role="SUPER_ADMIN"
    )
    normal_user = _create_user(
        db_session, "member@example.com", "MemberSecret!1", system_role="USER"
    )

    # Unauthorized request rejected
    assert client.get("/api/v1/admin/overview").status_code == 401

    # Wrong password rejected
    bad = client.post(
        "/api/v1/admin/login",
        json={"email": super_admin.email, "password": "wrong-password"},
    )
    assert bad.status_code == 401

    # Normal user denied admin login
    denied = client.post(
        "/api/v1/admin/login",
        json={"email": normal_user.email, "password": "MemberSecret!1"},
    )
    assert denied.status_code == 403

    # Valid Super Admin login succeeds
    ok = client.post(
        "/api/v1/admin/login",
        json={"email": super_admin.email, "password": "SuperSecret!1"},
    )
    assert ok.status_code == 200
    token = ok.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Overview returns real counts
    overview = client.get("/api/v1/admin/overview", headers=headers)
    assert overview.status_code == 200
    assert overview.json()["metrics"]["total_users"] == 2

    # Suspend normal user
    suspend = client.patch(
        f"/api/v1/admin/users/{normal_user.id}/status",
        json={"is_active": False},
        headers=headers,
    )
    assert suspend.status_code == 200
    assert suspend.json()["is_active"] is False

    # Cannot suspend self or super admin
    assert (
        client.patch(
            f"/api/v1/admin/users/{super_admin.id}/status",
            json={"is_active": False},
            headers=headers,
        ).status_code
        == 400
    )

    # Promote normal user to ADMIN (SUPER_ADMIN only)
    role_res = client.patch(
        f"/api/v1/admin/users/{normal_user.id}/role",
        json={"system_role": "ADMIN"},
        headers=headers,
    )
    assert role_res.status_code == 200
    assert role_res.json()["system_role"] == "ADMIN"

    # Config write & read
    cfg_put = client.patch(
        "/api/v1/admin/config/max_upload_mb",
        json={"value": {"limit": 250}, "description": "Max CSV upload size"},
        headers=headers,
    )
    assert cfg_put.status_code == 200
    cfg_list = client.get("/api/v1/admin/config", headers=headers)
    assert cfg_list.status_code == 200
    assert any(c["key"] == "max_upload_mb" for c in cfg_list.json())

    # Audit logs recorded
    actions = {
        a.action for a in db_session.scalars(select(AdminAuditLog)).all()
    }
    assert "admin_login_failed" in actions
    assert "admin_login_denied" in actions
    assert "admin_login" in actions
    assert "user_suspended" in actions
    assert "user_role_changed" in actions
    assert "platform_config_updated" in actions

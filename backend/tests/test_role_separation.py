from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMembership, WorkspaceRole


def _user(db: Session, email: str, system_role: str = "USER") -> User:
    u = User(
        email=email,
        full_name=email.split("@")[0].title(),
        hashed_password=hash_password("PassWord!123"),
        system_role=system_role,
        is_active=True,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _hdr(u: User) -> dict[str, str]:
    token = create_access_token(subject=str(u.id), email=u.email)
    return {"Authorization": f"Bearer {token}"}


def test_strict_role_separation_across_workspaces(
    client: TestClient, db_session: Session
) -> None:
    super_admin = _user(db_session, "sa@example.com", "SUPER_ADMIN")
    ws_admin = _user(db_session, "admin@example.com", "ADMIN")
    normal_user = _user(db_session, "user@example.com", "USER")
    other_owner = _user(db_session, "other@example.com", "USER")

    ws_a = Workspace(name="Workspace A", slug="ws-a", owner_id=ws_admin.id)
    ws_b = Workspace(name="Workspace B", slug="ws-b", owner_id=other_owner.id)
    db_session.add_all([ws_a, ws_b])
    db_session.flush()

    m_admin_a = WorkspaceMembership(
        workspace_id=ws_a.id, user_id=ws_admin.id, role=WorkspaceRole.OWNER
    )
    m_user_a = WorkspaceMembership(
        workspace_id=ws_a.id, user_id=normal_user.id, role=WorkspaceRole.VIEWER
    )
    # ws_admin is only a VIEWER in Workspace B
    m_admin_b = WorkspaceMembership(
        workspace_id=ws_b.id, user_id=ws_admin.id, role=WorkspaceRole.VIEWER
    )
    db_session.add_all([m_admin_a, m_user_a, m_admin_b])
    db_session.commit()

    # 1. USER cannot access Super Admin or Workspace Admin endpoints
    assert client.get("/api/v1/admin/overview", headers=_hdr(normal_user)).status_code == 403
    assert client.get("/api/v1/admin/users", headers=_hdr(normal_user)).status_code == 403
    assert (
        client.get(
            f"/api/v1/workspace-admin/workspaces/{ws_a.id}/members",
            headers=_hdr(normal_user),
        ).status_code
        == 403
    )

    # 2. ADMIN CANNOT access ANY global Super Admin endpoint
    for path in [
        "/api/v1/admin/overview",
        "/api/v1/admin/users",
        "/api/v1/admin/workspaces",
        "/api/v1/admin/datasets",
        "/api/v1/admin/system/health",
        "/api/v1/admin/audit-logs",
        "/api/v1/admin/config",
    ]:
        assert client.get(path, headers=_hdr(ws_admin)).status_code == 403, path

    assert (
        client.patch(
            f"/api/v1/admin/users/{normal_user.id}/status",
            json={"is_active": False},
            headers=_hdr(ws_admin),
        ).status_code
        == 403
    )

    # 3. ADMIN CAN manage Workspace A (where they are OWNER/ADMIN)
    managed = client.get("/api/v1/workspace-admin/workspaces", headers=_hdr(ws_admin))
    assert managed.status_code == 200
    assert [w["id"] for w in managed.json()] == [str(ws_a.id)]

    # 4. ADMIN CANNOT manage Workspace B (where they are only VIEWER)
    assert (
        client.get(
            f"/api/v1/workspace-admin/workspaces/{ws_b.id}/members",
            headers=_hdr(ws_admin),
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/workspace-admin/workspaces/{ws_b.id}/settings",
            json={"name": "Hacked"},
            headers=_hdr(ws_admin),
        ).status_code
        == 403
    )

    # 5. ADMIN can invite, update role, update settings, and remove member in Workspace A
    inv = client.post(
        f"/api/v1/workspace-admin/workspaces/{ws_a.id}/invitations",
        json={"email": "newbie@example.com", "role": "editor"},
        headers=_hdr(ws_admin),
    )
    assert inv.status_code == 201
    inv_id = inv.json()["id"]

    role_upd = client.patch(
        f"/api/v1/workspace-admin/workspaces/{ws_a.id}/members/{m_user_a.id}",
        json={"role": "editor"},
        headers=_hdr(ws_admin),
    )
    assert role_upd.status_code == 200
    assert role_upd.json()["role"] == "editor"

    settings_upd = client.patch(
        f"/api/v1/workspace-admin/workspaces/{ws_a.id}/settings",
        json={"name": "Workspace A Updated"},
        headers=_hdr(ws_admin),
    )
    assert settings_upd.status_code == 200
    assert settings_upd.json()["name"] == "Workspace A Updated"

    # Scoped audit logs recorded
    audits = client.get(
        f"/api/v1/workspace-admin/workspaces/{ws_a.id}/audit-logs",
        headers=_hdr(ws_admin),
    )
    assert audits.status_code == 200
    assert len(audits.json()) >= 3

    # Revoke invite & remove member
    assert (
        client.delete(
            f"/api/v1/workspace-admin/workspaces/{ws_a.id}/invitations/{inv_id}",
            headers=_hdr(ws_admin),
        ).status_code
        == 200
    )
    assert (
        client.delete(
            f"/api/v1/workspace-admin/workspaces/{ws_a.id}/members/{m_user_a.id}",
            headers=_hdr(ws_admin),
        ).status_code
        == 200
    )

    # 6. SUPER_ADMIN retains global platform access
    sa_overview = client.get("/api/v1/admin/overview", headers=_hdr(super_admin))
    assert sa_overview.status_code == 200
    assert sa_overview.json()["metrics"]["total_workspaces"] == 2

    # 7. Last-Super-Admin safeguard: cannot demote the sole active SUPER_ADMIN
    cannot_demote = client.patch(
        f"/api/v1/admin/users/{super_admin.id}/role",
        json={"system_role": "ADMIN"},
        headers=_hdr(super_admin),
    )
    assert cannot_demote.status_code == 400

    # 8. SUPER_ADMIN can promote ADMIN -> SUPER_ADMIN and demote back when 2+ exist
    promote = client.patch(
        f"/api/v1/admin/users/{ws_admin.id}/role",
        json={"system_role": "SUPER_ADMIN"},
        headers=_hdr(super_admin),
    )
    assert promote.status_code == 200
    assert promote.json()["system_role"] == "SUPER_ADMIN"

    demote = client.patch(
        f"/api/v1/admin/users/{ws_admin.id}/role",
        json={"system_role": "ADMIN"},
        headers=_hdr(super_admin),
    )
    assert demote.status_code == 200
    assert demote.json()["system_role"] == "ADMIN"

    # 9. ADMIN cannot self-promote to SUPER_ADMIN
    self_promote = client.patch(
        f"/api/v1/admin/users/{ws_admin.id}/role",
        json={"system_role": "SUPER_ADMIN"},
        headers=_hdr(ws_admin),
    )
    assert self_promote.status_code == 403

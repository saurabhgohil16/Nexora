from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.models.auth import PasswordResetToken
from app.models.user import User


def _register_user(
    client: TestClient,
    *,
    email: str = "alex@nexora.io",
    full_name: str = "Alex Mercer",
    password: str = "StrongPass123!",
) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": full_name, "password": password},
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_register_login_and_me(client: TestClient, db_session: Session) -> None:
    reg = _register_user(client)
    access = reg["access_token"]
    assert reg["user"]["email"] == "alex@nexora.io"

    # Password must be hashed, never plaintext
    db_user = db_session.query(User).filter(User.email == "alex@nexora.io").one()
    assert db_user.hashed_password != "StrongPass123!"
    assert db_user.hashed_password.startswith("$2")

    # Duplicate email blocked
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "alex@nexora.io",
            "full_name": "Alex",
            "password": "StrongPass123!",
        },
    )
    assert dup.status_code == 409

    # Login succeeds
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@nexora.io", "password": "StrongPass123!"},
    )
    assert login_res.status_code == 200

    # Wrong password fails
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@nexora.io", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # /me returns current user
    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "alex@nexora.io"


def test_refresh_rotation_reuse_detection_and_logout(client: TestClient) -> None:
    reg = _register_user(client)
    r1 = reg["refresh_token"]

    # Rotate r1 -> r2
    rot = client.post("/api/v1/auth/refresh", json={"refresh_token": r1})
    assert rot.status_code == 200
    r2 = rot.json()["refresh_token"]
    assert r2 != r1

    # Replay r1 (reuse attack) -> revokes family, returns 401
    replay = client.post("/api/v1/auth/refresh", json={"refresh_token": r1})
    assert replay.status_code == 401

    # r2 must now also be revoked because family was compromised
    r2_after = client.post("/api/v1/auth/refresh", json={"refresh_token": r2})
    assert r2_after.status_code == 401

    # Fresh login + explicit logout revokes token
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@nexora.io", "password": "StrongPass123!"},
    ).json()
    r3 = login_res["refresh_token"]
    out = client.post("/api/v1/auth/logout", json={"refresh_token": r3})
    assert out.status_code == 200
    after_logout = client.post("/api/v1/auth/refresh", json={"refresh_token": r3})
    assert after_logout.status_code == 401


def test_expired_access_token_rejected(client: TestClient) -> None:
    reg = _register_user(client)
    user_id = reg["user"]["id"]
    expired_token = create_access_token(
        subject=user_id,
        email="alex@nexora.io",
        expires_delta=timedelta(minutes=-5),
    )
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert res.status_code == 401


def test_password_reset_flow_and_single_use(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    _register_user(client)
    captured_tokens: list[str] = []

    def fake_send_email(*, to_email: str, reset_token: str) -> None:
        captured_tokens.append(reset_token)

    monkeypatch.setattr(
        "app.services.auth_service.send_password_reset_email", fake_send_email
    )

    forgot = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "alex@nexora.io"},
    )
    assert forgot.status_code == 200
    # Token must never appear in public API response
    assert "token" not in forgot.json()
    assert len(captured_tokens) == 1
    raw_token = captured_tokens[0]

    # Reset password succeeds once
    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "NewSecurePassword1!"},
    )
    assert reset_res.status_code == 200

    # Single-use: second attempt fails
    reuse_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "AnotherPassword1!"},
    )
    assert reuse_res.status_code == 400

    # New password works for login; old password fails
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "alex@nexora.io", "password": "StrongPass123!"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "alex@nexora.io", "password": "NewSecurePassword1!"},
        ).status_code
        == 200
    )

    # Expired reset token fails
    client.post("/api/v1/auth/forgot-password", json={"email": "alex@nexora.io"})
    expired_raw = captured_tokens[1]
    token_row = (
        db_session.query(PasswordResetToken)
        .filter(PasswordResetToken.used_at.is_(None))
        .one()
    )
    token_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db_session.commit()

    expired_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": expired_raw, "new_password": "ExpiredTryPassword1!"},
    )
    assert expired_res.status_code == 400


def test_workspace_rbac_and_isolation(client: TestClient) -> None:
    owner = _register_user(client, email="owner@nexora.io", full_name="Owner User")
    viewer = _register_user(client, email="viewer@nexora.io", full_name="Viewer User")
    outsider = _register_user(
        client, email="outsider@nexora.io", full_name="Outsider User"
    )

    owner_headers = {"Authorization": f"Bearer {owner['access_token']}"}
    viewer_headers = {"Authorization": f"Bearer {viewer['access_token']}"}
    outsider_headers = {"Authorization": f"Bearer {outsider['access_token']}"}

    # Unauthenticated blocked
    assert client.get("/api/v1/workspaces").status_code == 401

    # Owner creates a workspace
    ws_res = client.post(
        "/api/v1/workspaces",
        headers=owner_headers,
        json={"name": "Data Engineering Core", "description": "ETL & ML"},
    )
    assert ws_res.status_code == 201
    ws_id = ws_res.json()["id"]

    # Outsider cannot read or modify it
    assert (
        client.get(f"/api/v1/workspaces/{ws_id}", headers=outsider_headers).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/workspaces/{ws_id}",
            headers=outsider_headers,
            json={"name": "Hacked"},
        ).status_code
        == 403
    )

    # Owner adds viewer with VIEWER role
    add_res = client.post(
        f"/api/v1/workspaces/{ws_id}/members",
        headers=owner_headers,
        json={"email": "viewer@nexora.io", "role": "viewer"},
    )
    assert add_res.status_code == 201
    member_id = add_res.json()["id"]

    # Viewer can read workspace, but cannot update workspace or add members
    assert (
        client.get(f"/api/v1/workspaces/{ws_id}", headers=viewer_headers).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/workspaces/{ws_id}",
            headers=viewer_headers,
            json={"name": "Viewer Rename"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/workspaces/{ws_id}/members",
            headers=viewer_headers,
            json={"email": "outsider@nexora.io", "role": "editor"},
        ).status_code
        == 403
    )

    # Owner promotes viewer -> admin
    promote = client.patch(
        f"/api/v1/workspaces/{ws_id}/members/{member_id}",
        headers=owner_headers,
        json={"role": "admin"},
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "admin"

    # Now admin can update workspace
    upd = client.patch(
        f"/api/v1/workspaces/{ws_id}",
        headers=viewer_headers,
        json={"name": "Data Engineering Core v2"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Data Engineering Core v2"

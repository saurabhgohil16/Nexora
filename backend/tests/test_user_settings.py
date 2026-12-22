from pathlib import Path
import uuid

from fastapi.testclient import TestClient

from app.core.config import get_settings


def _register_and_login(
    client: TestClient, *, email: str, password: str = "StrongPass123!", full_name: str = "Alex Mercer"
) -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert reg.status_code == 201, reg.text
    return reg.json()


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_profile_update_and_avatar_lifecycle(client: TestClient, tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("AVATAR_STORAGE_DIR", str(tmp_path / "avatars"))
    get_settings.cache_clear()
    try:
        auth = _register_and_login(client, email="profile-user@nexora.io")
        headers = _auth_headers(auth["access_token"])

        me = client.get("/api/v1/users/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["email"] == "profile-user@nexora.io"

        updated = client.patch(
            "/api/v1/users/me",
            headers=headers,
            json={"full_name": "Alex Mercer Jr.", "job_title": "Lead Data Engineer"},
        )
        assert updated.status_code == 200
        assert updated.json()["full_name"] == "Alex Mercer Jr."
        assert updated.json()["job_title"] == "Lead Data Engineer"

        # Reject invalid file content (non-image bytes)
        bad_avatar = client.post(
            "/api/v1/users/me/avatar",
            headers=headers,
            files={"file": ("evil.png", b"not-a-real-png-file", "image/png")},
        )
        assert bad_avatar.status_code == 400

        # Valid 1x1 PNG header
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
        ok_avatar = client.post(
            "/api/v1/users/me/avatar",
            headers=headers,
            files={"file": ("avatar.png", png_bytes, "image/png")},
        )
        assert ok_avatar.status_code == 200
        assert ok_avatar.json()["avatar_filename"] is not None

        fetched = client.get("/api/v1/users/me/avatar", headers=headers)
        assert fetched.status_code == 200
        assert fetched.content == png_bytes

        deleted = client.delete("/api/v1/users/me/avatar", headers=headers)
        assert deleted.status_code == 200
        assert deleted.json()["avatar_filename"] is None

        missing = client.get("/api/v1/users/me/avatar", headers=headers)
        assert missing.status_code == 404
    finally:
        get_settings.cache_clear()


def test_password_change_sessions_and_logout_all(client: TestClient) -> None:
    auth = _register_and_login(client, email="sec-user@nexora.io")
    headers = _auth_headers(auth["access_token"])
    refresh_token = auth["refresh_token"]

    sessions = client.get("/api/v1/users/me/sessions", headers=headers)
    assert sessions.status_code == 200
    assert sessions.json()["active_session_count"] >= 1

    wrong = client.patch(
        "/api/v1/users/me/password",
        headers=headers,
        json={"current_password": "WrongPassword!", "new_password": "NewStrongPassword123!"},
    )
    assert wrong.status_code == 400

    changed = client.patch(
        "/api/v1/users/me/password",
        headers=headers,
        json={"current_password": "StrongPass123!", "new_password": "NewStrongPassword123!"},
    )
    assert changed.status_code == 200

    # Refresh token from prior session must now be revoked
    refresh_resp = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert refresh_resp.status_code == 401

    # Login with new password succeeds and creates a new session
    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": "sec-user@nexora.io", "password": "NewStrongPassword123!"},
    )
    assert relogin.status_code == 200
    new_headers = _auth_headers(relogin.json()["access_token"])
    new_refresh = relogin.json()["refresh_token"]

    logout_all = client.post("/api/v1/users/me/logout-all", headers=new_headers)
    assert logout_all.status_code == 200

    after_logout = client.get("/api/v1/users/me/sessions", headers=new_headers)
    assert after_logout.status_code == 200
    assert after_logout.json()["active_session_count"] == 0

    revoked_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert revoked_refresh.status_code == 401


def test_preferences_and_workspace_settings_isolation(client: TestClient) -> None:
    owner = _register_and_login(client, email="owner-ws@nexora.io", full_name="Owner User")
    other = _register_and_login(client, email="viewer-ws@nexora.io", full_name="Viewer User")
    owner_headers = _auth_headers(owner["access_token"])
    other_headers = _auth_headers(other["access_token"])

    owner_ws_list = client.get("/api/v1/workspaces", headers=owner_headers).json()
    owner_ws_id = owner_ws_list[0]["id"]

    # Other user cannot set owner's workspace as their default_workspace_id
    forbidden_pref = client.patch(
        "/api/v1/users/me/preferences",
        headers=other_headers,
        json={"default_workspace_id": owner_ws_id},
    )
    assert forbidden_pref.status_code == 403

    # Owner saves valid preferences
    saved_pref = client.patch(
        "/api/v1/users/me/preferences",
        headers=owner_headers,
        json={
            "default_workspace_id": owner_ws_id,
            "compact_dashboard": True,
            "default_landing_route": "/app/datasets",
        },
    )
    assert saved_pref.status_code == 200
    assert saved_pref.json()["default_workspace_id"] == owner_ws_id
    assert saved_pref.json()["compact_dashboard"] is True
    assert saved_pref.json()["default_landing_route"] == "/app/datasets"

    # Add other user as viewer to owner's workspace
    add_member = client.post(
        f"/api/v1/workspaces/{owner_ws_id}/members",
        headers=owner_headers,
        json={"email": "viewer-ws@nexora.io", "role": "viewer"},
    )
    assert add_member.status_code == 201

    viewer_settings = client.get(
        f"/api/v1/workspaces/{owner_ws_id}/settings",
        headers=other_headers,
    )
    assert viewer_settings.status_code == 200
    assert viewer_settings.json()["can_edit"] is False
    assert viewer_settings.json()["can_delete"] is False

    # Viewer cannot update workspace settings
    viewer_patch = client.patch(
        f"/api/v1/workspaces/{owner_ws_id}/settings",
        headers=other_headers,
        json={"name": "Hijacked Workspace"},
    )
    assert viewer_patch.status_code == 403

    # Owner can update workspace settings
    owner_patch = client.patch(
        f"/api/v1/workspaces/{owner_ws_id}/settings",
        headers=owner_headers,
        json={"name": "Analytics Core", "description": "Primary analytics hub"},
    )
    assert owner_patch.status_code == 200
    assert owner_patch.json()["workspace"]["name"] == "Analytics Core"
    assert owner_patch.json()["can_edit"] is True
    assert owner_patch.json()["can_delete"] is True


def test_account_deletion_preserves_other_users_workspaces(client: TestClient) -> None:
    alice = _register_and_login(client, email="alice-del@nexora.io", full_name="Alice")
    bob = _register_and_login(client, email="bob-keep@nexora.io", full_name="Bob")
    alice_headers = _auth_headers(alice["access_token"])
    bob_headers = _auth_headers(bob["access_token"])

    bob_ws_id = client.get("/api/v1/workspaces", headers=bob_headers).json()[0]["id"]
    # Add Alice as editor on Bob's workspace
    client.post(
        f"/api/v1/workspaces/{bob_ws_id}/members",
        headers=bob_headers,
        json={"email": "alice-del@nexora.io", "role": "editor"},
    )

    # Wrong password rejected
    bad_del = client.request(
        "DELETE",
        "/api/v1/users/me",
        headers=alice_headers,
        json={"current_password": "NotHerPassword"},
    )
    assert bad_del.status_code == 400

    # Correct password deletes Alice and her owned workspace, leaving Bob's workspace intact
    ok_del = client.request(
        "DELETE",
        "/api/v1/users/me",
        headers=alice_headers,
        json={"current_password": "StrongPass123!"},
    )
    assert ok_del.status_code == 200

    bob_ws = client.get(f"/api/v1/workspaces/{bob_ws_id}", headers=bob_headers)
    assert bob_ws.status_code == 200

    # Alice can no longer log in
    alice_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice-del@nexora.io", "password": "StrongPass123!"},
    )
    assert alice_login.status_code == 401

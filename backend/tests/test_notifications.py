from pathlib import Path
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.notification import NotificationCategory
from app.models.user import User
from app.services.notification_service import emit_notification


def _register(client: TestClient, email: str, name: str):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": name,
            "password": "StrongPassword123!",
        },
    )
    assert res.status_code == 201
    headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]
    return headers, ws_id, uuid.UUID(res.json()["user"]["id"])


def test_notifications_lifecycle_isolation_and_preferences(
    client: TestClient,
    db_session: Session,
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    h1, ws1, u1_id = _register(client, "notif1@nexora.io", "Notif One")
    h2, _, _ = _register(client, "notif2@nexora.io", "Notif Two")

    # Upload dataset triggers dataset_uploaded & dataset_processed notifications
    up = client.post(
        f"/api/v1/workspaces/{ws1}/datasets/upload",
        headers=h1,
        files={"file": ("metrics.csv", b"a,b\n1,2\n3,4\n", "text/csv")},
    )
    assert up.status_code == 201
    ds_id = up.json()["id"]

    # Check unread count & list
    unread = client.get("/api/v1/notifications/unread-count", headers=h1)
    assert unread.status_code == 200
    assert unread.json()["unread_count"] >= 2

    lst = client.get("/api/v1/notifications?page=1&page_size=1", headers=h1)
    assert lst.status_code == 200
    assert lst.json()["total"] >= 2
    assert len(lst.json()["items"]) == 1
    first_id = lst.json()["items"][0]["id"]

    # User 2 cannot access User 1's notification
    assert (
        client.patch(
            f"/api/v1/notifications/{first_id}/read", headers=h2
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/notifications/{first_id}", headers=h2
        ).status_code
        == 404
    )

    # Mark read & unread
    r_res = client.patch(
        f"/api/v1/notifications/{first_id}/read", headers=h1
    )
    assert r_res.status_code == 200
    assert r_res.json()["is_read"] is True

    u_res = client.patch(
        f"/api/v1/notifications/{first_id}/unread", headers=h1
    )
    assert u_res.status_code == 200
    assert u_res.json()["is_read"] is False

    # Resolve destination
    res_nav = client.get(
        f"/api/v1/notifications/{first_id}/resolve", headers=h1
    )
    assert res_nav.status_code == 200
    assert res_nav.json()["valid"] is True
    assert res_nav.json()["destination_path"] == f"/app/datasets/{ds_id}"

    # Deduplication on background retry
    user_obj = db_session.get(User, u1_id)
    assert user_obj is not None
    n1 = emit_notification(
        db_session,
        user_id=u1_id,
        workspace_id=uuid.UUID(ws1),
        category=NotificationCategory.PIPELINE_COMPLETED,
        title="Pipeline done",
        message="Run 1",
        dedupe_key="retry_key_123",
    )
    n2 = emit_notification(
        db_session,
        user_id=u1_id,
        workspace_id=uuid.UUID(ws1),
        category=NotificationCategory.PIPELINE_COMPLETED,
        title="Pipeline done",
        message="Run 1 retry",
        dedupe_key="retry_key_123",
    )
    assert n1 is not None and n2 is not None and n1.id == n2.id

    # Preferences enforcement: disable report_generated
    pref_put = client.put(
        "/api/v1/notifications/preferences",
        headers=h1,
        json={"enabled_categories": {"report_generated": False}},
    )
    assert pref_put.status_code == 200
    assert pref_put.json()["enabled_categories"]["report_generated"] is False

    suppressed = emit_notification(
        db_session,
        user_id=u1_id,
        workspace_id=uuid.UUID(ws1),
        category=NotificationCategory.REPORT_GENERATED,
        title="Suppressed",
        message="Should not persist",
    )
    assert suppressed is None

    # Mark all read & delete
    assert (
        client.patch("/api/v1/notifications/read-all", headers=h1).status_code
        == 200
    )
    assert (
        client.get("/api/v1/notifications/unread-count", headers=h1).json()[
            "unread_count"
        ]
        == 0
    )
    assert (
        client.delete(
            f"/api/v1/notifications/{first_id}", headers=h1
        ).status_code
        == 200
    )

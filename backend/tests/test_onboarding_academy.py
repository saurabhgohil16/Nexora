from fastapi.testclient import TestClient


def _register(client: TestClient, *, email: str, full_name: str = "New Analyst") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPass123!", "full_name": full_name},
    )
    assert res.status_code == 201, res.text
    return res.json()


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_new_user_onboarding_and_returning_persistence(client: TestClient) -> None:
    auth = _register(client, email="onboard-new@nexora.io")
    headers = _headers(auth["access_token"])

    # 1. Initial onboarding state
    res = client.get("/api/v1/onboarding", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["progress"]["welcome_completed"] is False
    assert body["progress"]["welcome_skipped"] is False
    assert body["progress"]["completed_tours"] == []
    assert body["total_count"] == 9
    # Only explore_workspace should be true initially; dataset items must be false
    items = {item["id"]: item["completed"] for item in body["checklist"]}
    assert items["explore_workspace"] is True
    assert items["upload_dataset"] is False
    assert items["check_quality"] is False

    # 2. Skip welcome onboarding -> persists
    skip = client.patch(
        "/api/v1/onboarding/progress",
        headers=headers,
        json={"welcome_skipped": True},
    )
    assert skip.status_code == 200
    assert skip.json()["progress"]["welcome_skipped"] is True

    # 3. Complete a tour + save step progress + last academy slug
    tour = client.patch(
        "/api/v1/onboarding/progress",
        headers=headers,
        json={
            "welcome_completed": True,
            "complete_tour_id": "app-overview",
            "tour_step_update": {"data-workflow": 2},
            "last_academy_slug": "getting-started",
        },
    )
    assert tour.status_code == 200
    prog = tour.json()["progress"]
    assert prog["welcome_completed"] is True
    assert "app-overview" in prog["completed_tours"]
    assert prog["tour_progress"]["data-workflow"] == 2
    assert prog["last_academy_slug"] == "getting-started"

    # 4. Returning user login preserves onboarding state
    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": "onboard-new@nexora.io", "password": "StrongPass123!"},
    )
    assert relogin.status_code == 200
    returning = client.get(
        "/api/v1/onboarding",
        headers=_headers(relogin.json()["access_token"]),
    )
    assert returning.status_code == 200
    assert returning.json()["progress"]["welcome_completed"] is True
    assert "app-overview" in returning.json()["progress"]["completed_tours"]

    # 5. Reset tours preserves welcome_completed while clearing completed_tours
    reset = client.post("/api/v1/onboarding/reset-tours", headers=headers)
    assert reset.status_code == 200
    assert reset.json()["progress"]["completed_tours"] == []
    assert reset.json()["progress"]["welcome_completed"] is True


def test_onboarding_checklist_tracks_real_actions_and_isolation(client: TestClient) -> None:
    alice = _register(client, email="alice-onb@nexora.io", full_name="Alice")
    bob = _register(client, email="bob-onb@nexora.io", full_name="Bob")
    alice_headers = _headers(alice["access_token"])
    bob_headers = _headers(bob["access_token"])

    alice_ws_id = client.get("/api/v1/workspaces", headers=alice_headers).json()[0]["id"]
    bob_ws_id = client.get("/api/v1/workspaces", headers=bob_headers).json()[0]["id"]

    # Bob cannot query Alice's workspace onboarding checklist
    forbidden = client.get(
        f"/api/v1/onboarding?workspace_id={alice_ws_id}",
        headers=bob_headers,
    )
    assert forbidden.status_code == 403

    # Alice uploads a real CSV dataset -> upload_dataset & preview_dataset become True
    csv_data = b"id,value,category\n1,10,A\n2,20,B\n3,30,A\n"
    upload = client.post(
        f"/api/v1/workspaces/{alice_ws_id}/datasets/upload",
        headers=alice_headers,
        files={"file": ("sales.csv", csv_data, "text/csv")},
        data={"name": "Sales Sample"},
    )
    assert upload.status_code in (200, 201), upload.text
    dataset_id = upload.json()["id"]

    after_upload = client.get(
        f"/api/v1/onboarding?workspace_id={alice_ws_id}",
        headers=alice_headers,
    ).json()
    items = {item["id"]: item["completed"] for item in after_upload["checklist"]}
    assert items["upload_dataset"] is True

    # Bob's workspace checklist remains unaffected
    bob_status = client.get(
        f"/api/v1/onboarding?workspace_id={bob_ws_id}",
        headers=bob_headers,
    ).json()
    bob_items = {item["id"]: item["completed"] for item in bob_status["checklist"]}
    assert bob_items["upload_dataset"] is False

    # Alice runs EDA -> explore_eda becomes True
    eda = client.get(
        f"/api/v1/workspaces/{alice_ws_id}/datasets/{dataset_id}/eda",
        headers=alice_headers,
    )
    assert eda.status_code == 200
    after_eda = client.get(
        f"/api/v1/onboarding?workspace_id={alice_ws_id}",
        headers=alice_headers,
    ).json()
    eda_items = {item["id"]: item["completed"] for item in after_eda["checklist"]}
    assert eda_items["explore_eda"] is True

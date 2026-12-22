from fastapi.testclient import TestClient


def _register(client: TestClient, *, email: str, full_name: str = "Search User") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPass123!", "full_name": full_name},
    )
    assert res.status_code == 201, res.text
    return res.json()


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_smart_search_exact_fuzzy_synonym_and_nl(client: TestClient) -> None:
    auth = _register(client, email="smart-search@nexora.io")
    headers = _headers(auth["access_token"])
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    # Upload a dataset so dataset search, column search, NL intent, and recommendations work
    csv_bytes = b"customer_id,revenue_usd,region\n1,120.5,North\n2,,South\n3,88.0,West\n"
    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("quarterly_sales.csv", csv_bytes, "text/csv")},
        data={"name": "Quarterly Sales Q4"},
    )
    assert up.status_code in (200, 201), up.text

    # 1. Exact title match
    exact = client.get("/api/v1/search?q=Quarterly%20Sales%20Q4", headers=headers)
    assert exact.status_code == 200
    assert any(r["title"] == "Quarterly Sales Q4" for r in exact.json()["results"])

    # 2. Fuzzy typo tolerance
    fuzzy = client.get("/api/v1/search?q=visulization", headers=headers)
    assert fuzzy.status_code == 200
    assert any("Visualization" in r["title"] for r in fuzzy.json()["results"])

    # 3. Synonym matching ("charts" -> Visualization Studio)
    syn = client.get("/api/v1/search?q=charts", headers=headers)
    assert syn.status_code == 200
    assert "visualization" in syn.json()["expanded_terms"]
    assert any("Visualization" in r["title"] for r in syn.json()["results"])

    # 4. Natural-language intent ("Find my latest uploaded dataset")
    nl = client.get("/api/v1/search?q=Find%20my%20latest%20uploaded%20dataset", headers=headers)
    assert nl.status_code == 200
    assert nl.json()["detected_intent"] == "latest_datasets"
    assert any(r["title"] == "Quarterly Sales Q4" for r in nl.json()["results"])

    # 5. Column-name matching
    col = client.get("/api/v1/search?q=revenue_usd", headers=headers)
    assert col.status_code == 200
    assert any(r["type"] == "dataset" and r["title"] == "Quarterly Sales Q4" for r in col.json()["results"])

    # 6. Search history + recommendations
    rec = client.post(
        "/api/v1/search/history",
        headers=headers,
        json={"query": "charts", "category": "module"},
    )
    assert rec.status_code == 200
    recs = client.get(f"/api/v1/search/recommendations?workspace_id={ws_id}", headers=headers)
    assert recs.status_code == 200
    assert any(h["query"] == "charts" for h in recs.json()["recent_searches"])
    assert len(recs.json()["recommendations"]) >= 1

    # 7. Clear search history
    cleared = client.delete("/api/v1/search/history", headers=headers)
    assert cleared.status_code == 200
    hist = client.get("/api/v1/search/history", headers=headers)
    assert hist.status_code == 200
    assert hist.json() == []


def test_search_workspace_and_history_isolation(client: TestClient) -> None:
    alice = _register(client, email="alice-search@nexora.io", full_name="Alice")
    bob = _register(client, email="bob-search@nexora.io", full_name="Bob")
    alice_headers = _headers(alice["access_token"])
    bob_headers = _headers(bob["access_token"])

    alice_ws_id = client.get("/api/v1/workspaces", headers=alice_headers).json()[0]["id"]
    csv_bytes = b"secret_col,val\n1,99\n"
    client.post(
        f"/api/v1/workspaces/{alice_ws_id}/datasets/upload",
        headers=alice_headers,
        files={"file": ("secret_alpha.csv", csv_bytes, "text/csv")},
        data={"name": "Secret Alpha Dataset"},
    )
    client.post(
        "/api/v1/search/history",
        headers=alice_headers,
        json={"query": "secret alpha"},
    )

    # Bob must NOT see Alice's dataset or history
    bob_res = client.get("/api/v1/search?q=Secret%20Alpha", headers=bob_headers)
    assert bob_res.status_code == 200
    assert all(r["title"] != "Secret Alpha Dataset" for r in bob_res.json()["results"])

    bob_hist = client.get("/api/v1/search/history", headers=bob_headers)
    assert bob_hist.status_code == 200
    assert bob_hist.json() == []

    # Bob cannot hint Alice's workspace_id
    bob_forb = client.get(f"/api/v1/search?q=test&workspace_id={alice_ws_id}", headers=bob_headers)
    assert bob_forb.status_code == 403

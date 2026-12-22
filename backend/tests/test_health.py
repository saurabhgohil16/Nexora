from fastapi.testclient import TestClient


def test_root_endpoint(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200
    payload = response.json()
    assert payload["service"] == "NEXORA API"
    assert payload["health"] == "/api/v1/health"


def test_health_endpoint_structure(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code in (200, 503)
    payload = response.json()
    assert payload["status"] in ("healthy", "degraded")
    assert "postgresql" in payload["dependencies"]
    assert "redis" in payload["dependencies"]

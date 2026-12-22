import io
from pathlib import Path

from fastapi.testclient import TestClient
import pandas as pd

from app.core.config import settings


def _register_and_get_workspace(
    client: TestClient, email: str, name: str
) -> tuple[dict[str, str], str]:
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
    ws_res = client.get("/api/v1/workspaces", headers=headers)
    assert ws_res.status_code == 200
    ws_id = ws_res.json()[0]["id"]
    return headers, ws_id


def test_csv_upload_preview_version_download_and_delete(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    headers, ws_id = _register_and_get_workspace(
        client, "data1@nexora.io", "Data User"
    )

    csv_bytes = (
        b"id,customer,spend,active\n"
        b"1,Alice,120.5,true\n"
        b"2,Bob,,false\n"
        b"3,Charlie,340.0,true\n"
        b"4,Diana,85.25,true\n"
        b"5,Evan,199.0,false\n"
    )

    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("customers.csv", csv_bytes, "text/csv")},
        data={"name": "Customer Spend"},
    )
    assert up.status_code == 201, up.text
    payload = up.json()
    ds_id = payload["id"]
    assert payload["name"] == "Customer Spend"
    assert payload["file_format"] == "csv"
    assert payload["row_count"] == 5
    assert payload["column_count"] == 4
    assert payload["status"] == "ready"
    assert payload["profiling_summary"]["total_missing"] == 1

    # Paginated preview (page 1 & page 2 with page_size=2)
    p1 = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/preview?page=1&page_size=2",
        headers=headers,
    )
    assert p1.status_code == 200
    p1_data = p1.json()
    assert len(p1_data["rows"]) == 2
    assert p1_data["rows"][0]["row_number"] == 1
    assert p1_data["rows"][1]["data"]["spend"] is None
    assert p1_data["total_pages"] == 3

    p2 = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/preview?page=2&page_size=2",
        headers=headers,
    )
    assert p2.status_code == 200
    assert p2.json()["rows"][0]["row_number"] == 3
    assert p2.json()["rows"][0]["data"]["customer"] == "Charlie"

    # Rename
    ren = client.patch(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}",
        headers=headers,
        json={"name": "Customer Spend Q4"},
    )
    assert ren.status_code == 200
    assert ren.json()["name"] == "Customer Spend Q4"

    # Create version
    ver = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/versions",
        headers=headers,
        json={"note": "Baseline snapshot"},
    )
    assert ver.status_code == 201
    assert ver.json()["version_number"] == 2

    # Download original
    dl = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/download",
        headers=headers,
    )
    assert dl.status_code == 200
    assert dl.content == csv_bytes

    # Delete
    dele = client.delete(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}",
        headers=headers,
    )
    assert dele.status_code == 200
    assert (
        client.get(
            f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}",
            headers=headers,
        ).status_code
        == 404
    )


def test_xlsx_upload_and_listing_pagination(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    headers, ws_id = _register_and_get_workspace(
        client, "excel@nexora.io", "Excel User"
    )

    df = pd.DataFrame(
        {"region": ["East", "West", "North"], "revenue": [1000, 2500, 1800]}
    )
    buf = io.BytesIO()
    df.to_excel(buf, index=False, engine="openpyxl")
    buf.seek(0)

    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={
            "file": (
                "regional_sales.xlsx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert up.status_code == 201, up.text
    assert up.json()["file_format"] == "xlsx"
    assert up.json()["row_count"] == 3
    assert up.json()["column_count"] == 2

    # Upload a second CSV for filtering/pagination
    client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("alpha.csv", b"a,b\n1,2\n", "text/csv")},
    )

    listing = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets?file_format=xlsx&page=1&page_size=1",
        headers=headers,
    )
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["file_format"] == "xlsx"


def test_invalid_oversized_and_unauthorized_uploads(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    owner_headers, ws_id = _register_and_get_workspace(
        client, "owner_ds@nexora.io", "Owner DS"
    )
    outsider_headers, _ = _register_and_get_workspace(
        client, "outsider_ds@nexora.io", "Outsider DS"
    )

    # Disallowed extension
    bad_ext = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=owner_headers,
        files={"file": ("script.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    # Malformed XLSX (plain text disguised as .xlsx)
    bad_xlsx = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=owner_headers,
        files={"file": ("fake.xlsx", b"not-a-zip-file", "application/octet-stream")},
    )
    assert bad_xlsx.status_code == 400

    # Exceeds max file size
    monkeypatch.setattr(settings, "DATASET_MAX_FILE_SIZE_MB", 0)
    too_big = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=owner_headers,
        files={"file": ("small.csv", b"a,b\n1,2\n", "text/csv")},
    )
    assert too_big.status_code == 413

    # Unauthorized outsider blocked
    unauth = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets",
        headers=outsider_headers,
    )
    assert unauth.status_code == 403

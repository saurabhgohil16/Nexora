from pathlib import Path

from fastapi.testclient import TestClient
import pandas as pd

from app.analytics.cleaning_engine import execute_cleaning_operation
from app.core.config import settings


def _setup_dataset(client: TestClient, tmp_path: Path, monkeypatch):
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "cleaner@nexora.io",
            "full_name": "Cleaner User",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    csv_data = (
        b"id,city,spend,email,score\n"
        b"1, New York ,100.0,alice@example.com,10\n"
        b"2,new york,,bob@example.com,20\n"
        b"2,new york,,bob@example.com,20\n"
        b"3,,250.5,bad-email,30\n"
        b"4,Boston,9999.0,diana@example.com,40\n"
        b"5,BOSTON,120.25,evan@example.com,50\n"
    )
    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("dirty.csv", csv_data, "text/csv")},
    )
    assert up.status_code == 201
    return headers, ws_id, up.json()["id"]


def test_all_12_cleaning_operations_unit() -> None:
    df = pd.DataFrame(
        {
            "id": [1, 2, 2, 3, 4],
            "city": [" ny ", "NY", "NY", None, "Boston"],
            "spend": [10.0, None, None, 40.0, 100.0],
            "flag": ["true", "false", "false", "true", "false"],
            "extra": ["a", "b", "b", "c", "d"],
        }
    )

    # 1. detect_missing
    _, cols, rows = execute_cleaning_operation(df, "detect_missing", {})
    assert rows == 3 and "spend" in cols

    # 2. fill_missing_numeric
    d2, _, aff2 = execute_cleaning_operation(
        df, "fill_missing_numeric", {"column": "spend", "strategy": "median"}
    )
    assert aff2 == 2 and d2["spend"].isna().sum() == 0

    # 3. fill_missing_categorical
    d3, _, aff3 = execute_cleaning_operation(
        d2, "fill_missing_categorical", {"column": "city", "strategy": "constant", "fill_value": "Unknown"}
    )
    assert aff3 == 1 and d3["city"].isna().sum() == 0

    # 4. remove_duplicates
    d4, _, aff4 = execute_cleaning_operation(
        d3, "remove_duplicates", {"subset": ["id"], "keep": "first"}
    )
    assert aff4 == 1 and len(d4) == 4

    # 5. standardize_text
    d5, _, _ = execute_cleaning_operation(
        d4, "standardize_text", {"columns": ["city"], "case": "title", "trim_whitespace": True}
    )
    assert d5.loc[0, "city"] == "Ny"

    # 6. convert_dtype
    d6, _, _ = execute_cleaning_operation(
        d5, "convert_dtype", {"column": "flag", "target_type": "boolean"}
    )
    assert str(d6["flag"].dtype) == "boolean"

    # 7. numeric_transform
    d7, _, _ = execute_cleaning_operation(
        d6, "numeric_transform", {"column": "spend", "method": "min_max_scale"}
    )
    assert d7["spend"].min() == 0.0 and d7["spend"].max() == 1.0

    # 8. sort_records
    d8, _, _ = execute_cleaning_operation(
        d7, "sort_records", {"columns": ["id"], "ascending": False}
    )
    assert int(d8.iloc[0]["id"]) == 4

    # 9. filter_rows
    d9, _, dropped = execute_cleaning_operation(
        d8, "filter_rows", {"column": "id", "operator": "gte", "value": 2}
    )
    assert dropped == 1 and len(d9) == 3

    # 10. remove_unwanted_records
    d10, _, removed = execute_cleaning_operation(
        d9, "remove_unwanted_records", {"column": "id", "operator": "eq", "value": 4}
    )
    assert removed == 1 and len(d10) == 2

    # 11. rename_columns
    d11, _, _ = execute_cleaning_operation(
        d10, "rename_columns", {"mapping": {"city": "metro_area"}}
    )
    assert "metro_area" in d11.columns

    # 12. delete_columns
    d12, _, _ = execute_cleaning_operation(
        d11, "delete_columns", {"columns": ["extra"]}
    )
    assert "extra" not in d12.columns


def test_cleaning_preview_apply_version_restore_and_quality_api(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_dataset(client, tmp_path, monkeypatch)

    # Initial quality assessment detects missing, duplicate, invalid email, outlier
    q1 = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/quality",
        headers=headers,
    )
    assert q1.status_code == 200, q1.text
    q1_data = q1.json()
    assert q1_data["overall_score"] < 100.0
    assert q1_data["duplicate_pct"] > 0
    assert q1_data["missing_pct"] > 0
    assert q1_data["invalid_count"] >= 1
    assert q1_data["outlier_count"] >= 1
    assert len(q1_data["recommendations"]) > 0

    # Preview remove_duplicates without mutating dataset
    prev = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/cleaning/preview",
        headers=headers,
        json={"operation_name": "remove_duplicates", "parameters": {"keep": "first"}},
    )
    assert prev.status_code == 200
    assert prev.json()["rows_before"] == 6
    assert prev.json()["rows_after"] == 5

    # Apply remove_duplicates -> creates v2
    app1 = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/cleaning/apply",
        headers=headers,
        json={"operation_name": "remove_duplicates", "parameters": {"keep": "first"}},
    )
    assert app1.status_code == 200
    assert app1.json()["version_number"] == 2
    assert app1.json()["affected_rows"] == 1

    # Apply fill_missing_numeric -> creates v3
    app2 = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/cleaning/apply",
        headers=headers,
        json={
            "operation_name": "fill_missing_numeric",
            "parameters": {"column": "spend", "strategy": "median"},
        },
    )
    assert app2.status_code == 200
    assert app2.json()["version_number"] == 3

    # Quality score should improve after removing duplicates and filling missing numeric values
    q2 = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/quality",
        headers=headers,
    )
    assert q2.status_code == 200
    assert q2.json()["overall_score"] > q1_data["overall_score"]
    assert q2.json()["duplicate_pct"] == 0.0

    # History contains both operations
    hist = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/cleaning/history",
        headers=headers,
    )
    assert hist.status_code == 200
    assert len(hist.json()) == 2

    # Restore v1 -> creates v4 with original 6 rows
    rest = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/versions/1/restore",
        headers=headers,
    )
    assert rest.status_code == 200
    assert rest.json()["current_version"] == 4
    assert rest.json()["row_count"] == 6

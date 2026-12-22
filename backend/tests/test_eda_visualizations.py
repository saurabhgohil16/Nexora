from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app.core.config import settings


def _setup_known_dataset(client: TestClient, tmp_path: Path, monkeypatch):
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "eda@nexora.io",
            "full_name": "EDA Analyst",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    # Known dataset:
    # x = [10, 20, 20, 30, 70] -> mean=30, median=20, mode=20, min=10, max=70, q1=20, q3=30, iqr=10
    # y = [20, 40, 40, 60, 140] -> exact linear 2*x -> Pearson=1.0, Spearman=1.0
    # cat = [A, A, A, B, None] -> unique=2, missing=1, A=75%, B=25%
    csv_bytes = (
        b"x,y,category\n"
        b"10,20,A\n"
        b"20,40,A\n"
        b"20,40,A\n"
        b"30,60,B\n"
        b"70,140,\n"
    )
    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("known_stats.csv", csv_bytes, "text/csv")},
    )
    assert up.status_code == 201
    return headers, ws_id, up.json()["id"]


def test_eda_known_statistical_results(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_known_dataset(client, tmp_path, monkeypatch)

    res = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/eda",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    eda = res.json()

    assert eda["summary"]["row_count"] == 5
    assert eda["summary"]["column_count"] == 3
    assert eda["summary"]["total_missing"] == 1

    x_stat = next(s for s in eda["numerical_stats"] if s["column"] == "x")
    assert x_stat["mean"] == pytest.approx(30.0, abs=1e-4)
    assert x_stat["median"] == pytest.approx(20.0, abs=1e-4)
    assert x_stat["mode"] == pytest.approx(20.0, abs=1e-4)
    assert x_stat["min"] == pytest.approx(10.0, abs=1e-4)
    assert x_stat["max"] == pytest.approx(70.0, abs=1e-4)
    assert x_stat["q1"] == pytest.approx(20.0, abs=1e-4)
    assert x_stat["q3"] == pytest.approx(30.0, abs=1e-4)
    assert x_stat["iqr"] == pytest.approx(10.0, abs=1e-4)
    # Sample variance of [10, 20, 20, 30, 70] = ((400+100+100+0+1600)/4) = 550.0
    assert x_stat["variance"] == pytest.approx(550.0, abs=1e-3)
    assert x_stat["std_dev"] == pytest.approx(23.4521, abs=1e-3)

    # Outlier check: upper fence = 30 + 1.5*10 = 45 -> 70 is an outlier
    out_x = next(
        o for o in eda["distributions"]["outlier_summaries"] if o["column"] == "x"
    )
    assert out_x["outlier_count"] == 1
    assert 70.0 in out_x["sample_outliers"]

    # Categorical stats
    cat_stat = next(
        c for c in eda["categorical_stats"] if c["column"] == "category"
    )
    assert cat_stat["unique_count"] == 2
    assert cat_stat["missing_count"] == 1
    assert cat_stat["most_frequent"] == "A"
    assert cat_stat["top_categories"][0]["percentage"] == pytest.approx(75.0)

    # Pearson & Spearman correlations between x and y == 1.0
    pearson = eda["correlations"]["pearson"]
    spearman = eda["correlations"]["spearman"]
    assert pearson["matrix"][0][1] == pytest.approx(1.0, abs=1e-4)
    assert spearman["matrix"][0][1] == pytest.approx(1.0, abs=1e-4)


def test_visualization_compatibility_and_crud(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_known_dataset(client, tmp_path, monkeypatch)

    # Incompatible: scatter with categorical X axis must fail 400
    bad_scatter = client.post(
        f"/api/v1/workspaces/{ws_id}/visualizations/preview",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "chart_type": "scatter",
            "config": {"x_axis": "category", "y_axis": "y"},
        },
    )
    assert bad_scatter.status_code == 400

    # Valid bar chart with sum aggregation and filter
    bar_prev = client.post(
        f"/api/v1/workspaces/{ws_id}/visualizations/preview",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "chart_type": "bar",
            "config": {
                "x_axis": "category",
                "y_axis": "x",
                "aggregation": "sum",
                "color": "#165E73",
            },
        },
    )
    assert bar_prev.status_code == 200
    pts = {p["x"]: p["y"] for p in bar_prev.json()["data"]}
    assert pts["A"] == pytest.approx(50.0)
    assert pts["B"] == pytest.approx(30.0)

    # Save visualization
    create_res = client.post(
        f"/api/v1/workspaces/{ws_id}/visualizations",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "title": "Category Spend Sum",
            "chart_type": "bar",
            "config": {
                "x_axis": "category",
                "y_axis": "x",
                "aggregation": "sum",
                "color": "#1B8EC2",
            },
        },
    )
    assert create_res.status_code == 201
    viz_id = create_res.json()["id"]

    # List & live data
    assert len(client.get(f"/api/v1/workspaces/{ws_id}/visualizations", headers=headers).json()) == 1
    live_data = client.get(
        f"/api/v1/workspaces/{ws_id}/visualizations/{viz_id}/data",
        headers=headers,
    )
    assert live_data.status_code == 200
    assert len(live_data.json()["data"]) == 2

    # Rename/Edit
    upd = client.patch(
        f"/api/v1/workspaces/{ws_id}/visualizations/{viz_id}",
        headers=headers,
        json={"title": "Category Spend Average", "config": {"x_axis": "category", "y_axis": "x", "aggregation": "avg", "color": "#165E73"}},
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Category Spend Average"

    # Delete
    del_res = client.delete(
        f"/api/v1/workspaces/{ws_id}/visualizations/{viz_id}",
        headers=headers,
    )
    assert del_res.status_code == 200
    assert len(client.get(f"/api/v1/workspaces/{ws_id}/visualizations", headers=headers).json()) == 0

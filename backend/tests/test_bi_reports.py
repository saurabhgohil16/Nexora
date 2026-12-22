import io
from pathlib import Path

from fastapi.testclient import TestClient
import pandas as pd

from app.core.config import settings


def test_bi_dashboard_metrics_and_report_exports(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    monkeypatch.setattr(settings, "ML_MODEL_STORAGE_DIR", str(tmp_path / "models"))

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "bi@nexora.io",
            "full_name": "BI Director",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    # 1. Upload dataset (10 rows)
    csv_bytes = (
        b"x1,x2,target\n"
        b"1,2,5\n2,3,8\n3,4,11\n4,5,14\n5,6,17\n"
        b"6,7,20\n7,8,23\n8,9,26\n9,10,29\n10,11,32\n"
    )
    ds = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("revenue_model.csv", csv_bytes, "text/csv")},
    ).json()
    ds_id = ds["id"]

    # 2. Run quality assessment
    q = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/{ds_id}/quality/assess",
        headers=headers,
    ).json()

    # 3. Create saved visualization
    client.post(
        f"/api/v1/workspaces/{ws_id}/visualizations",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "title": "X1 vs Target",
            "chart_type": "scatter",
            "config": {"x_axis": "x1", "y_axis": "target", "color": "#165E73"},
        },
    )

    # 4. Train ML model
    client.post(
        f"/api/v1/workspaces/{ws_id}/ml/models/train",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "name": "Revenue Linear",
            "task_type": "regression",
            "algorithm": "linear_regression",
            "target_column": "target",
            "feature_columns": ["x1", "x2"],
        },
    )

    # 5. Create and execute pipeline (produces 1 output dataset)
    wf = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines",
        headers=headers,
        json={
            "name": "BI Prep",
            "nodes": [
                {"id": "n1", "data": {"nodeType": "dataset_input", "config": {"dataset_id": ds_id}}},
                {"id": "n2", "data": {"nodeType": "output_generation", "config": {"output_name": "BI Curated"}}},
            ],
            "edges": [{"id": "e1", "source": "n1", "target": "n2"}],
        },
    ).json()
    client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf['id']}/execute",
        headers=headers,
    )

    # Verify Dashboard KPIs match exact DB state
    dash_res = client.get(
        f"/api/v1/workspaces/{ws_id}/dashboard?days=30",
        headers=headers,
    )
    assert dash_res.status_code == 200, dash_res.text
    dash = dash_res.json()
    kpis = dash["kpis"]
    assert kpis["total_datasets"] == 2  # uploaded + pipeline output
    assert kpis["total_records_processed"] == 20
    assert kpis["average_quality_score"] == q["overall_score"]
    assert kpis["total_pipeline_executions"] == 1
    assert kpis["successful_executions"] == 1
    assert kpis["failed_executions"] == 0
    assert kpis["total_saved_visualizations"] == 1
    assert kpis["total_trained_models"] == 1
    assert len(dash["recent_activities"]) >= 4

    # Export PDF report
    pdf_res = client.post(
        f"/api/v1/workspaces/{ws_id}/reports/export",
        headers=headers,
        json={
            "title": "Executive BI Summary",
            "report_format": "pdf",
            "dataset_id": ds_id,
        },
    )
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-")

    # Export XLSX report & verify contents
    xlsx_res = client.post(
        f"/api/v1/workspaces/{ws_id}/reports/export",
        headers=headers,
        json={
            "title": "Executive BI Workbook",
            "report_format": "xlsx",
            "dataset_id": ds_id,
        },
    )
    assert xlsx_res.status_code == 200
    xl = pd.ExcelFile(io.BytesIO(xlsx_res.content), engine="openpyxl")
    assert "Summary" in xl.sheet_names
    assert "EDA_Numerical" in xl.sheet_names
    assert "ML_Models" in xl.sheet_names

    # Export CSV report & verify contents
    csv_res = client.post(
        f"/api/v1/workspaces/{ws_id}/reports/export",
        headers=headers,
        json={
            "title": "Executive BI CSV",
            "report_format": "csv",
            "dataset_id": ds_id,
        },
    )
    assert csv_res.status_code == 200
    assert "revenue_model" in csv_res.text

    # Report history persisted
    hist = client.get(f"/api/v1/workspaces/{ws_id}/reports", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 3

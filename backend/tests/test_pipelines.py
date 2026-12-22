from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app.analytics.pipeline_engine import (
    PipelineValidationError,
    validate_pipeline_graph,
)
from app.core.config import settings


def _setup_pipeline_workspace(client: TestClient, tmp_path: Path, monkeypatch):
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "pipe@nexora.io",
            "full_name": "Pipeline Engineer",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    csv_bytes = (
        b"id,region,amount\n"
        b"1,east,100\n"
        b"1,east,100\n"
        b"2,east,\n"
        b"3,west,200\n"
        b"4,west,300\n"
    )
    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("orders.csv", csv_bytes, "text/csv")},
    )
    assert up.status_code == 201
    return headers, ws_id, up.json()["id"]


def test_dag_validation_and_circular_dependency_detection() -> None:
    # Circular dependency A -> B -> A
    nodes = [
        {"id": "n1", "data": {"nodeType": "dataset_input", "config": {"dataset_id": "1"}}},
        {"id": "n2", "data": {"nodeType": "duplicate_removal", "config": {}}},
        {"id": "n3", "data": {"nodeType": "row_filtering", "config": {"column": "id"}}},
        {"id": "n4", "data": {"nodeType": "output_generation", "config": {"output_name": "out"}}},
    ]
    cyclic_edges = [
        {"id": "e1", "source": "n1", "target": "n2"},
        {"id": "e2", "source": "n2", "target": "n3"},
        {"id": "e3", "source": "n3", "target": "n2"},
        {"id": "e4", "source": "n3", "target": "n4"},
    ]
    with pytest.raises(PipelineValidationError, match="Circular dependency"):
        validate_pipeline_graph(nodes, cyclic_edges)

    # Disconnected node
    with pytest.raises(PipelineValidationError, match="disconnected"):
        validate_pipeline_graph(
            nodes,
            [
                {"id": "e1", "source": "n1", "target": "n2"},
                {"id": "e4", "source": "n2", "target": "n4"},
            ],
        )

    # Valid DAG topological ordering
    valid_edges = [
        {"id": "e1", "source": "n1", "target": "n2"},
        {"id": "e2", "source": "n2", "target": "n3"},
        {"id": "e3", "source": "n3", "target": "n4"},
    ]
    plan = validate_pipeline_graph(nodes, valid_edges)
    assert plan == ["n1", "n2", "n3", "n4"]


def test_pipeline_execution_all_8_nodes_and_failure_retry(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_pipeline_workspace(client, tmp_path, monkeypatch)

    nodes = [
        {"id": "in1", "data": {"nodeType": "dataset_input", "label": "Orders", "config": {"dataset_id": ds_id}}},
        {"id": "val1", "data": {"nodeType": "data_validation", "label": "Validate", "config": {"required_columns": ["id", "region", "amount"], "allow_nulls": True, "fail_on_error": True}}},
        {"id": "miss1", "data": {"nodeType": "missing_values", "label": "Fill Amount", "config": {"column": "amount", "strategy": "median"}}},
        {"id": "dup1", "data": {"nodeType": "duplicate_removal", "label": "Dedupe", "config": {"subset": ["id"], "keep": "first"}}},
        {"id": "col1", "data": {"nodeType": "column_transform", "label": "Upper Region", "config": {"action": "standardize_text", "column": "region", "case": "upper"}}},
        {"id": "filt1", "data": {"nodeType": "row_filtering", "label": "Keep Positive", "config": {"column": "amount", "operator": "gt", "value": "0"}}},
        {"id": "agg1", "data": {"nodeType": "aggregation", "label": "Sum by Region", "config": {"group_by": ["region"], "target_column": "amount", "agg_func": "sum"}}},
        {"id": "out1", "data": {"nodeType": "output_generation", "label": "Save Summary", "config": {"output_name": "Regional Revenue", "output_format": "csv"}}},
    ]
    edges = [
        {"id": "e1", "source": "in1", "target": "val1"},
        {"id": "e2", "source": "val1", "target": "miss1"},
        {"id": "e3", "source": "miss1", "target": "dup1"},
        {"id": "e4", "source": "dup1", "target": "col1"},
        {"id": "e5", "source": "col1", "target": "filt1"},
        {"id": "e6", "source": "filt1", "target": "agg1"},
        {"id": "e7", "source": "agg1", "target": "out1"},
    ]

    wf = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines",
        headers=headers,
        json={"name": "ETL Orders Pipeline", "nodes": nodes, "edges": edges},
    )
    assert wf.status_code == 201
    wf_id = wf.json()["id"]

    # Validate
    val_res = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf_id}/validate",
        headers=headers,
    )
    assert val_res.status_code == 200
    assert val_res.json()["execution_plan"] == [
        "in1", "val1", "miss1", "dup1", "col1", "filt1", "agg1", "out1"
    ]

    # Execute
    exe_res = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf_id}/execute",
        headers=headers,
    )
    assert exe_res.status_code == 200, exe_res.text
    exe = exe_res.json()
    assert exe["status"] == "completed"
    assert len(exe["output_dataset_ids"]) == 1
    assert exe["node_statuses"]["agg1"]["rows_out"] == 2  # EAST and WEST

    # Output dataset is accessible in workspace
    out_ds_id = exe["output_dataset_ids"][0]
    ds_detail = client.get(
        f"/api/v1/workspaces/{ws_id}/datasets/{out_ds_id}",
        headers=headers,
    )
    assert ds_detail.status_code == 200
    assert ds_detail.json()["name"] == "Regional Revenue"
    assert ds_detail.json()["row_count"] == 2

    # Failure & Retry flow: require a missing column so val1 fails
    bad_nodes = [dict(n) for n in nodes]
    bad_nodes[1] = {
        "id": "val1",
        "data": {
            "nodeType": "data_validation",
            "label": "Validate",
            "config": {"required_columns": ["non_existent_col"], "fail_on_error": True},
        },
    }
    client.patch(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf_id}",
        headers=headers,
        json={"nodes": bad_nodes},
    )
    fail_exe = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf_id}/execute",
        headers=headers,
    ).json()
    assert fail_exe["status"] == "failed"
    assert fail_exe["failed_node_id"] == "val1"

    # Fix workflow and retry failed execution
    client.patch(
        f"/api/v1/workspaces/{ws_id}/pipelines/{wf_id}",
        headers=headers,
        json={"nodes": nodes},
    )
    retry_exe = client.post(
        f"/api/v1/workspaces/{ws_id}/pipelines/executions/{fail_exe['id']}/retry",
        headers=headers,
    )
    assert retry_exe.status_code == 200
    assert retry_exe.json()["status"] == "completed"

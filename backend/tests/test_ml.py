import io
from pathlib import Path

from fastapi.testclient import TestClient
import numpy as np
import pandas as pd
import pytest

from app.core.config import settings
from app.ml.ml_engine import MLValidationError, load_verified_artifact


def _setup_ml_workspace(client: TestClient, tmp_path: Path, monkeypatch):
    monkeypatch.setattr(settings, "DATASET_STORAGE_DIR", str(tmp_path / "ds"))
    monkeypatch.setattr(settings, "ML_MODEL_STORAGE_DIR", str(tmp_path / "models"))

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "ml@nexora.io",
            "full_name": "ML Engineer",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    ws_id = client.get("/api/v1/workspaces", headers=headers).json()[0]["id"]

    rng = np.random.default_rng(42)
    n = 60
    x1 = rng.uniform(0, 10, n)
    x2 = rng.uniform(0, 5, n)
    cat = rng.choice(["A", "B"], n)
    y_reg = 2.0 * x1 + 3.0 * x2 + 5.0
    y_cls = np.where(x1 + x2 > 7.5, "high", "low")

    df = pd.DataFrame(
        {
            "x1": np.round(x1, 3),
            "x2": np.round(x2, 3),
            "segment": cat,
            "target_reg": np.round(y_reg, 3),
            "target_cls": y_cls,
        }
    )
    buf = io.StringIO()
    df.to_csv(buf, index=False)

    up = client.post(
        f"/api/v1/workspaces/{ws_id}/datasets/upload",
        headers=headers,
        files={"file": ("ml_data.csv", buf.getvalue().encode("utf-8"), "text/csv")},
    )
    assert up.status_code == 201
    return headers, ws_id, up.json()["id"]


def test_all_regression_algorithms_and_prediction(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_ml_workspace(client, tmp_path, monkeypatch)

    # Incompatible task + algorithm rejected
    bad = client.post(
        f"/api/v1/workspaces/{ws_id}/ml/models/train",
        headers=headers,
        json={
            "dataset_id": ds_id,
            "name": "Invalid Combo",
            "task_type": "regression",
            "algorithm": "logistic_regression",
            "target_column": "target_reg",
            "feature_columns": ["x1", "x2"],
        },
    )
    assert bad.status_code == 400

    for algo in [
        "linear_regression",
        "decision_tree_regressor",
        "random_forest_regressor",
    ]:
        res = client.post(
            f"/api/v1/workspaces/{ws_id}/ml/models/train",
            headers=headers,
            json={
                "dataset_id": ds_id,
                "name": f"Model {algo}",
                "task_type": "regression",
                "algorithm": algo,
                "target_column": "target_reg",
                "feature_columns": ["x1", "x2", "segment"],
                "test_size": 0.2,
                "random_state": 42,
            },
        )
        assert res.status_code == 201, res.text
        model = res.json()
        assert model["status"] == "ready"
        assert "mae" in model["metrics"]
        assert "rmse" in model["metrics"]
        assert model["metrics"]["r2_score"] > 0.7

        if algo == "linear_regression":
            # Predict 2*5 + 3*2 + 5 = 21.0
            pred = client.post(
                f"/api/v1/workspaces/{ws_id}/ml/models/{model['id']}/predict",
                headers=headers,
                json={"records": [{"x1": 5.0, "x2": 2.0, "segment": "A"}]},
            )
            assert pred.status_code == 200
            assert pred.json()["predictions"][0]["prediction"] == pytest.approx(
                21.0, abs=0.2
            )

            # Missing feature fails 400
            bad_pred = client.post(
                f"/api/v1/workspaces/{ws_id}/ml/models/{model['id']}/predict",
                headers=headers,
                json={"records": [{"x1": 5.0}]},
            )
            assert bad_pred.status_code == 400


def test_all_classification_algorithms_and_artifact_integrity(
    client: TestClient, tmp_path: Path, monkeypatch
) -> None:
    headers, ws_id, ds_id = _setup_ml_workspace(client, tmp_path, monkeypatch)

    last_model_id = None
    for algo in [
        "logistic_regression",
        "decision_tree_classifier",
        "random_forest_classifier",
    ]:
        res = client.post(
            f"/api/v1/workspaces/{ws_id}/ml/models/train",
            headers=headers,
            json={
                "dataset_id": ds_id,
                "name": f"Cls {algo}",
                "task_type": "classification",
                "algorithm": algo,
                "target_column": "target_cls",
                "feature_columns": ["x1", "x2", "segment"],
                "test_size": 0.2,
                "random_state": 42,
            },
        )
        assert res.status_code == 201, res.text
        model = res.json()
        assert model["status"] == "ready"
        assert model["metrics"]["accuracy"] >= 0.75
        assert "confusion_matrix" in model["metrics"]
        last_model_id = model["id"]

        pred = client.post(
            f"/api/v1/workspaces/{ws_id}/ml/models/{last_model_id}/predict",
            headers=headers,
            json={"records": [{"x1": 9.0, "x2": 4.0, "segment": "A"}]},
        )
        assert pred.status_code == 200
        assert pred.json()["predictions"][0]["prediction"] == "high"
        assert "probabilities" in pred.json()["predictions"][0]

    # Tampered artifact fails HMAC verification
    artifact_file = (
        tmp_path / "models" / ws_id / str(last_model_id) / "model.joblib"
    )
    artifact_file.write_bytes(b"tampered-bytes")
    with pytest.raises(MLValidationError, match="integrity verification"):
        load_verified_artifact(artifact_file)

    # Experiment history & delete
    hist = client.get(f"/api/v1/workspaces/{ws_id}/ml/models", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 3
    del_res = client.delete(
        f"/api/v1/workspaces/{ws_id}/ml/models/{last_model_id}",
        headers=headers,
    )
    assert del_res.status_code == 200

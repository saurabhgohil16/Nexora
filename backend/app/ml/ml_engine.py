import hashlib
import hmac
import io
from pathlib import Path
import shutil
from typing import Any
import uuid

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

from app.analytics.dataset_profiler import _read_dataframe, _to_json_scalar
from app.core.config import settings

REGRESSION_ALGORITHMS = {
    "linear_regression",
    "decision_tree_regressor",
    "random_forest_regressor",
}

CLASSIFICATION_ALGORITHMS = {
    "logistic_regression",
    "decision_tree_classifier",
    "random_forest_classifier",
}


class MLValidationError(ValueError):
    """Raised when ML training or prediction inputs are invalid."""


def get_model_storage_root() -> Path:
    root = Path(settings.ML_MODEL_STORAGE_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _sign_bytes(data: bytes) -> str:
    return hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        data,
        hashlib.sha256,
    ).hexdigest()


def save_signed_artifact(
    pipeline: Pipeline,
    *,
    workspace_id: uuid.UUID,
    model_id: uuid.UUID,
) -> Path:
    target_dir = (get_model_storage_root() / str(workspace_id) / str(model_id)).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = (target_dir / "model.joblib").resolve()
    sig_path = (target_dir / "model.sig").resolve()

    buf = io.BytesIO()
    joblib.dump(pipeline, buf)
    raw = buf.getvalue()
    artifact_path.write_bytes(raw)
    sig_path.write_text(_sign_bytes(raw), encoding="utf-8")
    return artifact_path


def load_verified_artifact(artifact_path: Path) -> Pipeline:
    resolved = artifact_path.resolve()
    root = get_model_storage_root()
    if root not in resolved.parents:
        raise MLValidationError("Model artifact path is outside trusted storage.")
    sig_path = resolved.with_suffix(".sig")
    if not resolved.exists() or not sig_path.exists():
        raise MLValidationError("Model artifact or integrity signature missing.")

    raw = resolved.read_bytes()
    expected_sig = sig_path.read_text(encoding="utf-8").strip()
    if not hmac.compare_digest(_sign_bytes(raw), expected_sig):
        raise MLValidationError("Model artifact failed integrity verification.")

    return joblib.load(io.BytesIO(raw))


def delete_model_artifacts(workspace_id: uuid.UUID, model_id: uuid.UUID) -> None:
    target_dir = (get_model_storage_root() / str(workspace_id) / str(model_id)).resolve()
    if target_dir.exists() and target_dir.is_dir():
        shutil.rmtree(target_dir, ignore_errors=True)


def validate_training_config(
    *,
    file_path: Path,
    file_format: str,
    task_type: str,
    algorithm: str,
    target_column: str,
    feature_columns: list[str],
    test_size: float,
) -> None:
    if task_type == "regression" and algorithm not in REGRESSION_ALGORITHMS:
        raise MLValidationError(
            f"Algorithm '{algorithm}' is incompatible with regression task."
        )
    if task_type == "classification" and algorithm not in CLASSIFICATION_ALGORITHMS:
        raise MLValidationError(
            f"Algorithm '{algorithm}' is incompatible with classification task."
        )
    if not feature_columns:
        raise MLValidationError("Select at least one feature column.")
    if len(feature_columns) > settings.ML_MAX_FEATURES:
        raise MLValidationError(
            f"Feature count exceeds limit of {settings.ML_MAX_FEATURES}."
        )
    if target_column in feature_columns:
        raise MLValidationError("Target column cannot also be a feature column.")
    if not (0.1 <= test_size <= 0.5):
        raise MLValidationError("test_size must be between 0.1 and 0.5.")

    df = _read_dataframe(file_path, file_format)
    missing = [c for c in [target_column, *feature_columns] if c not in df.columns]
    if missing:
        raise MLValidationError(f"Unknown columns: {', '.join(missing)}")

    valid_df = df.dropna(subset=[target_column])
    if len(valid_df) < 6:
        raise MLValidationError(
            "Dataset must contain at least 6 non-null target rows for training."
        )

    if task_type == "regression":
        num_target = pd.to_numeric(valid_df[target_column], errors="coerce")
        if num_target.isna().any():
            raise MLValidationError(
                f"Regression target '{target_column}' must contain numeric values."
            )
    else:
        if valid_df[target_column].nunique() < 2:
            raise MLValidationError(
                f"Classification target '{target_column}' must have at least 2 distinct classes."
            )


def _build_estimator(algorithm: str, random_state: int):
    if algorithm == "linear_regression":
        return LinearRegression()
    if algorithm == "decision_tree_regressor":
        return DecisionTreeRegressor(max_depth=12, random_state=random_state)
    if algorithm == "random_forest_regressor":
        return RandomForestRegressor(
            n_estimators=50, max_depth=12, random_state=random_state, n_jobs=1
        )
    if algorithm == "logistic_regression":
        return LogisticRegression(max_iter=1000, random_state=random_state)
    if algorithm == "decision_tree_classifier":
        return DecisionTreeClassifier(max_depth=12, random_state=random_state)
    if algorithm == "random_forest_classifier":
        return RandomForestClassifier(
            n_estimators=50, max_depth=12, random_state=random_state, n_jobs=1
        )
    raise MLValidationError(f"Unsupported algorithm: {algorithm}")


def train_and_evaluate_model(
    *,
    file_path: Path,
    file_format: str,
    workspace_id: uuid.UUID,
    model_id: uuid.UUID,
    task_type: str,
    algorithm: str,
    target_column: str,
    feature_columns: list[str],
    test_size: float = 0.2,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train a Scikit-learn pipeline with strict train/test isolation to prevent data leakage."""
    df = _read_dataframe(file_path, file_format)
    df = df.dropna(subset=[target_column]).copy()

    if len(df) > settings.ML_MAX_TRAINING_ROWS:
        df = df.sample(n=settings.ML_MAX_TRAINING_ROWS, random_state=random_state)

    X = df[feature_columns].copy()
    y = df[target_column].copy()

    if task_type == "regression":
        y = pd.to_numeric(y, errors="coerce")
    else:
        y = y.astype(str)

    # Identify numeric vs categorical features
    numeric_features = [
        c for c in feature_columns if pd.api.types.is_numeric_dtype(X[c]) and not pd.api.types.is_bool_dtype(X[c])
    ]
    categorical_features = [c for c in feature_columns if c not in numeric_features]

    feature_schema = [
        {
            "name": c,
            "semantic_type": "numeric" if c in numeric_features else "categorical",
        }
        for c in feature_columns
    ]

    # Split BEFORE fitting any transformers to prevent data leakage
    stratify_y = None
    if task_type == "classification":
        counts = y.value_counts()
        if (counts >= 2).all() and len(y) * test_size >= len(counts):
            stratify_y = y

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=random_state,
        stratify=stratify_y,
    )

    transformers = []
    if numeric_features:
        transformers.append(
            (
                "num",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="median")),
                        ("scaler", StandardScaler()),
                    ]
                ),
                numeric_features,
            )
        )
    if categorical_features:
        transformers.append(
            (
                "cat",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        (
                            "encoder",
                            OneHotEncoder(
                                handle_unknown="ignore", sparse_output=False
                            ),
                        ),
                    ]
                ),
                categorical_features,
            )
        )

    preprocessor = ColumnTransformer(transformers=transformers, remainder="drop")
    estimator = _build_estimator(algorithm, random_state)
    pipeline = Pipeline(
        steps=[("preprocessor", preprocessor), ("estimator", estimator)]
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    if task_type == "regression":
        mae = float(mean_absolute_error(y_test, y_pred))
        mse = float(mean_squared_error(y_test, y_pred))
        rmse = float(np.sqrt(mse))
        r2 = float(r2_score(y_test, y_pred)) if len(y_test) > 1 else 0.0
        metrics: dict[str, Any] = {
            "mae": round(mae, 4),
            "mse": round(mse, 4),
            "rmse": round(rmse, 4),
            "r2_score": round(r2, 4),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
        }
    else:
        labels = sorted([str(lbl) for lbl in np.unique(np.concatenate([y_test.to_numpy(), y_pred]))])
        cm = confusion_matrix(y_test, y_pred, labels=labels)
        roc_auc: float | None = None
        roc_auc_note: str | None = None

        if hasattr(pipeline, "predict_proba"):
            try:
                proba = pipeline.predict_proba(X_test)
                if len(pipeline.classes_) == 2 and y_test.nunique() == 2:
                    pos_label = pipeline.classes_[1]
                    y_bin = (y_test == pos_label).astype(int)
                    roc_auc = round(float(roc_auc_score(y_bin, proba[:, 1])), 4)
                elif len(pipeline.classes_) > 2 and y_test.nunique() == len(pipeline.classes_):
                    roc_auc = round(
                        float(
                            roc_auc_score(
                                y_test, proba, multi_class="ovr", average="weighted"
                            )
                        ),
                        4,
                    )
                else:
                    roc_auc_note = "ROC-AUC undefined for classes missing in test split."
            except Exception:
                roc_auc_note = "ROC-AUC could not be computed for this split."
        else:
            roc_auc_note = "Estimator does not expose probability scores."

        metrics = {
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(
                float(precision_score(y_test, y_pred, average="weighted", zero_division=0)),
                4,
            ),
            "recall": round(
                float(recall_score(y_test, y_pred, average="weighted", zero_division=0)),
                4,
            ),
            "f1_score": round(
                float(f1_score(y_test, y_pred, average="weighted", zero_division=0)),
                4,
            ),
            "roc_auc": roc_auc,
            "roc_auc_note": roc_auc_note,
            "confusion_matrix": {"labels": labels, "matrix": cm.tolist()},
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
        }

    artifact_path = save_signed_artifact(
        pipeline, workspace_id=workspace_id, model_id=model_id
    )

    feature_importance = _extract_feature_importance(pipeline)
    if feature_importance:
        metrics["feature_importance"] = feature_importance

    return {
        "feature_schema": feature_schema,
        "metrics": metrics,
        "artifact_path": str(artifact_path),
    }


def _extract_feature_importance(pipeline: Pipeline, top_k: int = 15) -> list[dict[str, Any]]:
    """Extract normalized feature importances or absolute linear coefficients safely."""
    try:
        preprocessor = pipeline.named_steps.get("preprocessor")
        estimator = pipeline.named_steps.get("estimator")
        if preprocessor is None or estimator is None:
            return []
        names = [str(n) for n in preprocessor.get_feature_names_out()]
        if hasattr(estimator, "feature_importances_"):
            raw = np.asarray(estimator.feature_importances_, dtype=float)
        elif hasattr(estimator, "coef_"):
            coef = np.asarray(estimator.coef_, dtype=float)
            raw = np.mean(np.abs(coef), axis=0) if coef.ndim > 1 else np.abs(coef)
        else:
            return []
        if len(raw) != len(names) or len(raw) == 0:
            return []
        total = float(raw.sum())
        pairs = sorted(
            [
                {
                    "feature": names[i],
                    "importance": round(float(raw[i] / total), 4) if total > 0 else 0.0,
                }
                for i in range(len(names))
            ],
            key=lambda x: x["importance"],
            reverse=True,
        )
        return pairs[:top_k]
    except Exception:
        return []


def train_kmeans_clustering(
    *,
    file_path: Path,
    file_format: str,
    feature_columns: list[str],
    n_clusters: int = 3,
    random_state: int = 42,
) -> dict[str, Any]:
    """Run reproducible K-Means clustering with inertia, silhouette score, and cluster summaries."""
    if not feature_columns:
        raise MLValidationError("Select at least one numeric feature for clustering.")
    if not (2 <= n_clusters <= 12):
        raise MLValidationError("n_clusters must be between 2 and 12.")

    df = _read_dataframe(file_path, file_format)
    missing = [c for c in feature_columns if c not in df.columns]
    if missing:
        raise MLValidationError(f"Unknown columns: {', '.join(missing)}")

    work = df[feature_columns].apply(pd.to_numeric, errors="coerce")
    if work.dropna(how="all").empty or len(work) < n_clusters + 1:
        raise MLValidationError(
            "Dataset does not have enough valid rows for the requested cluster count."
        )

    prep = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    X_scaled = prep.fit_transform(work)
    km = KMeans(n_clusters=n_clusters, n_init="auto", random_state=random_state)
    labels = km.fit_predict(X_scaled)

    sil: float | None = None
    if len(set(labels)) >= 2 and len(X_scaled) > n_clusters:
        sil = round(float(silhouette_score(X_scaled, labels)), 4)

    summary_df = work.copy()
    summary_df["__cluster"] = labels
    clusters: list[dict[str, Any]] = []
    for cid in range(n_clusters):
        sub = summary_df[summary_df["__cluster"] == cid]
        clusters.append(
            {
                "cluster": int(cid),
                "size": int(len(sub)),
                "percentage": round((len(sub) / max(1, len(summary_df))) * 100, 2),
                "centroids": {
                    col: _to_json_scalar(sub[col].mean()) for col in feature_columns
                },
            }
        )

    return {
        "algorithm": "kmeans",
        "n_clusters": int(n_clusters),
        "inertia": round(float(km.inertia_), 4),
        "silhouette_score": sil,
        "row_count": int(len(summary_df)),
        "clusters": clusters,
    }


def predict_with_model(
    *,
    artifact_path: Path,
    feature_schema: list[dict[str, str]],
    task_type: str,
    records: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    if not records:
        raise MLValidationError("Provide at least one input record for prediction.")
    if len(records) > 1000:
        raise MLValidationError("Batch prediction limited to 1000 records per request.")

    # Validate each record against saved feature_schema
    normalized_rows: list[dict[str, Any]] = []
    for idx, rec in enumerate(records):
        row: dict[str, Any] = {}
        for feat in feature_schema:
            fname = feat["name"]
            if fname not in rec:
                raise MLValidationError(
                    f"Record {idx + 1} is missing required feature '{fname}'."
                )
            val = rec[fname]
            if feat["semantic_type"] == "numeric":
                if val is None or val == "":
                    row[fname] = np.nan
                else:
                    try:
                        row[fname] = float(val)
                    except (TypeError, ValueError) as exc:
                        raise MLValidationError(
                            f"Record {idx + 1} feature '{fname}' must be numeric."
                        ) from exc
            else:
                row[fname] = None if val is None else str(val)
        normalized_rows.append(row)

    pipeline = load_verified_artifact(artifact_path)
    input_df = pd.DataFrame(normalized_rows)
    preds = pipeline.predict(input_df)

    probas = None
    classes = None
    if task_type == "classification" and hasattr(pipeline, "predict_proba"):
        try:
            probas = pipeline.predict_proba(input_df)
            classes = [str(c) for c in pipeline.classes_]
        except Exception:
            probas = None

    results: list[dict[str, Any]] = []
    for i, pred in enumerate(preds):
        item: dict[str, Any] = {"prediction": _to_json_scalar(pred)}
        if probas is not None and classes is not None:
            item["probabilities"] = {
                classes[j]: round(float(probas[i][j]), 4)
                for j in range(len(classes))
            }
        results.append(item)
    return results

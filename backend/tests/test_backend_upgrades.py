from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from app.analytics.cleaning_engine import (
    CleaningConfigError,
    analyze_missing_patterns,
    execute_cleaning_operation,
    execute_cleaning_recipe,
    write_dataframe_to_file,
)
from app.analytics.dataset_profiler import (
    profile_dataset,
    profile_large_csv_chunked,
)
from app.analytics.eda_engine import compute_eda_report
from app.analytics.quality_engine import (
    assess_dataset_quality,
    compare_quality_scores,
    evaluate_validation_rules,
)
from app.analytics.visualization_engine import compute_chart_data
from app.ml.ml_engine import train_and_evaluate_model, train_kmeans_clustering


def test_phase1_json_datetime_and_chunked_profiler(tmp_path: Path) -> None:
    df = pd.DataFrame(
        {
            "event_date": ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04"],
            "amount": [10.0, 20.0, np.nan, 40.0],
            "category": ["A", "B", "A", "B"],
        }
    )
    json_path = tmp_path / "events.json"
    write_dataframe_to_file(df, json_path, "json")
    prof = profile_dataset(json_path, "json")
    schema_map = {c["name"]: c["semantic_type"] for c in prof["schema_json"]}
    assert schema_map["event_date"] == "datetime"
    assert schema_map["amount"] == "numeric"

    jsonl_path = tmp_path / "events.jsonl"
    write_dataframe_to_file(df, jsonl_path, "jsonl")
    prof_l = profile_dataset(jsonl_path, "jsonl")
    assert prof_l["row_count"] == 4

    csv_path = tmp_path / "events.csv"
    write_dataframe_to_file(df, csv_path, "csv")
    chunked = profile_large_csv_chunked(csv_path, chunk_size=2)
    assert chunked["row_count"] == 4
    assert chunked["total_missing"] == 1


def test_phase2_cleaning_upgrades_and_ast_safety() -> None:
    df = pd.DataFrame(
        {
            "price": [10.0, np.nan, 12.0, 11.0, 13.0, 1000.0],
            "full_name": ["Alice Smith", "Bob Jones", "Carol Lee", "Dan Kay", "Eve Roe", "Fox Max"],
            "qty": [2, 3, 4, 5, 6, 1],
            "cat": ["x", "y", "x", "z", "y", "x"],
        }
    )

    # ffill & bfill
    filled, _, cnt = execute_cleaning_operation(
        df, "fill_missing_numeric", {"column": "price", "strategy": "ffill"}
    )
    assert cnt == 1
    assert filled.loc[1, "price"] == 10.0

    # IQR outlier capping
    capped, _, n_out = execute_cleaning_operation(
        filled, "cap_outliers", {"column": "price", "method": "iqr", "threshold": 1.5}
    )
    assert n_out >= 1
    assert capped["price"].max() < 1000.0

    # Safe AST derived column
    derived, _, _ = execute_cleaning_operation(
        capped, "derive_column", {"new_column": "total", "expression": "round(price * qty, 2)"}
    )
    assert "total" in derived.columns
    assert derived.loc[0, "total"] == 20.0

    # Reject malicious code execution attempt
    with pytest.raises(CleaningConfigError):
        execute_cleaning_operation(
            capped,
            "derive_column",
            {"new_column": "bad", "expression": "__import__('os').system('echo nope')"},
        )

    # Split & merge
    split_df, _, _ = execute_cleaning_operation(
        df, "split_column", {"column": "full_name", "delimiter": " ", "into": ["first", "last"]}
    )
    assert list(split_df["first"].head(2)) == ["Alice", "Bob"]

    merged, _, _ = execute_cleaning_operation(
        split_df, "merge_columns", {"columns": ["first", "last"], "new_column": "joined", "separator": "-"}
    )
    assert merged.loc[0, "joined"] == "Alice-Smith"

    # Encoding
    enc, cols, _ = execute_cleaning_operation(
        df, "encode_categorical", {"column": "cat", "method": "onehot"}
    )
    assert len(cols) == 3

    # Missing patterns
    patterns = analyze_missing_patterns(df)
    assert patterns["rows_with_missing"] == 1

    # Recipe execution + atomic error reporting
    res_df, history = execute_cleaning_recipe(
        df,
        [
            {"operation_name": "fill_missing_numeric", "parameters": {"column": "price", "strategy": "median"}},
            {"operation_name": "cap_outliers", "parameters": {"column": "price", "method": "iqr"}},
        ],
    )
    assert len(history) == 2
    assert res_df["price"].isna().sum() == 0

    with pytest.raises(CleaningConfigError, match="step 2"):
        execute_cleaning_recipe(
            df,
            [
                {"operation_name": "fill_missing_numeric", "parameters": {"column": "price", "strategy": "median"}},
                {"operation_name": "unknown_op", "parameters": {}},
            ],
        )


def test_phase3_quality_explanation_and_rules(tmp_path: Path) -> None:
    df = pd.DataFrame(
        {
            "id": [1, 2, 2, 4],
            "age": [25, -5, 30, 40],
            "code": ["AB12", "bad", "CD34", "EF56"],
            "tier": ["free", "pro", "invalid", "pro"],
            "min_v": [1, 10, 5, 2],
            "max_v": [5, 8, 9, 6],
        }
    )
    csv_path = tmp_path / "q.csv"
    write_dataframe_to_file(df, csv_path, "csv")

    q = assess_dataset_quality(csv_path, "csv")
    assert "scoring_explanation" in q
    assert q["scoring_explanation"]["weights"]["completeness"] == 0.30

    delta = compare_quality_scores({"overall_score": 70.0}, {"overall_score": 92.5})
    assert delta["overall_score"] == 22.5

    rules_res = evaluate_validation_rules(
        df,
        [
            {"id": "r_unique", "type": "unique", "column": "id"},
            {"id": "r_age", "type": "numeric_range", "column": "age", "min": 0, "max": 120},
            {"id": "r_code", "type": "regex", "column": "code", "pattern": r"^[A-Z]{2}\d{2}$"},
            {"id": "r_tier", "type": "allowed_values", "column": "tier", "values": ["free", "pro"]},
            {"id": "r_cross", "type": "cross_column", "left_column": "max_v", "right_column": "min_v", "operator": "gte"},
        ],
    )
    assert rules_res["total_rules"] == 5
    assert rules_res["failed_rules"] == 5
    by_id = {r["id"]: r for r in rules_res["results"]}
    assert 1 in by_id["r_age"]["failing_row_indices"]
    assert 1 in by_id["r_cross"]["failing_row_indices"]


def test_phase4_5_eda_insights_and_new_charts(tmp_path: Path) -> None:
    df = pd.DataFrame(
        {
            "x": [1, 2, 3, 4, 5, 6, 7, 8, 9, 100],
            "y": [2, 4, 6, 8, 10, 12, 14, 16, 18, 200],
            "grp": ["A"] * 9 + ["B"],
            "sub": ["s1", "s2"] * 5,
        }
    )
    csv_path = tmp_path / "eda.csv"
    write_dataframe_to_file(df, csv_path, "csv")

    eda = compute_eda_report(csv_path, "csv")
    x_stat = next(s for s in eda["numerical_stats"] if s["column"] == "x")
    assert "skewness" in x_stat and x_stat["skewness"] is not None
    assert "kurtosis" in x_stat
    assert "p5" in x_stat and "p95" in x_stat
    assert len(eda["multicollinearity_pairs"]) >= 1
    assert len(eda["class_imbalance"]) == 1
    assert len(eda["insights"]) >= 2

    donut = compute_chart_data(
        csv_path, "csv", chart_type="donut", config={"x_axis": "grp", "aggregation": "count"}
    )
    assert donut["chart_type"] == "donut"
    assert len(donut["data"]) == 2

    box = compute_chart_data(csv_path, "csv", chart_type="boxplot", config={"x_axis": "x"})
    assert box["data"][0]["outlier_count"] >= 1

    stacked = compute_chart_data(
        csv_path,
        "csv",
        chart_type="stacked_bar",
        config={"x_axis": "grp", "group_by": "sub", "aggregation": "count"},
    )
    assert stacked["chart_type"] == "stacked_bar"
    assert stacked["meta"]["series_keys"] == ["s1", "s2"]


def test_phase7_ml_feature_importance_and_clustering(tmp_path: Path, monkeypatch) -> None:
    import uuid
    from app.core.config import settings

    monkeypatch.setattr(settings, "ML_MODEL_STORAGE_DIR", str(tmp_path / "models"))
    rng = np.random.default_rng(42)
    x1 = rng.normal(0, 1, 60)
    x2 = rng.normal(0, 1, 60)
    y = 3.0 * x1 - 0.5 * x2 + rng.normal(0, 0.1, 60)
    df = pd.DataFrame({"x1": x1, "x2": x2, "y": y})
    csv_path = tmp_path / "ml.csv"
    write_dataframe_to_file(df, csv_path, "csv")

    trained = train_and_evaluate_model(
        file_path=csv_path,
        file_format="csv",
        workspace_id=uuid.uuid4(),
        model_id=uuid.uuid4(),
        task_type="regression",
        algorithm="linear_regression",
        target_column="y",
        feature_columns=["x1", "x2"],
    )
    assert "feature_importance" in trained["metrics"]
    assert len(trained["metrics"]["feature_importance"]) == 2

    clusters = train_kmeans_clustering(
        file_path=csv_path,
        file_format="csv",
        feature_columns=["x1", "x2"],
        n_clusters=3,
    )
    assert clusters["n_clusters"] == 3
    assert clusters["inertia"] > 0
    assert clusters["silhouette_score"] is not None
    assert sum(c["size"] for c in clusters["clusters"]) == 60

from pathlib import Path
import re
from typing import Any

import numpy as np
import pandas as pd

from app.analytics.dataset_profiler import _read_dataframe

# Reproducible Quality Scoring Weights (Sum = 1.00)
QUALITY_WEIGHTS = {
    "completeness": 0.30,
    "uniqueness": 0.20,
    "validity": 0.20,
    "consistency": 0.15,
    "type_correctness": 0.15,
}

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _compute_iqr_outliers(series: pd.Series) -> int:
    clean = pd.to_numeric(series, errors="coerce").dropna()
    if len(clean) < 4:
        return 0
    q1 = float(clean.quantile(0.25))
    q3 = float(clean.quantile(0.75))
    iqr = q3 - q1
    if iqr == 0:
        return 0
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    return int(((clean < lower) | (clean > upper)).sum())


def assess_dataset_quality(file_path: Path, file_format: str) -> dict[str, Any]:
    """
    Evaluate 5 data quality dimensions and detect missing values, duplicates,
    invalid formats, inconsistent casing/whitespace, and IQR outliers.
    """
    df = _read_dataframe(file_path, file_format)
    row_count, col_count = df.shape
    total_cells = max(1, int(row_count * col_count))

    total_missing = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum())

    total_invalid = 0
    total_inconsistent = 0
    total_mistyped = 0
    total_outliers = 0
    total_categorical_cells = 0

    column_metrics: list[dict[str, Any]] = []
    recommendations: list[dict[str, str]] = []

    for col in df.columns:
        series = df[col]
        missing_count = int(series.isna().sum())
        missing_pct = round((missing_count / max(1, row_count)) * 100, 2)
        non_null = series.dropna()

        col_invalid = 0
        col_inconsistent = 0
        col_mistyped = 0
        col_outliers = 0

        is_numeric = bool(pd.api.types.is_numeric_dtype(series)) and not bool(
            pd.api.types.is_bool_dtype(series)
        )

        if is_numeric:
            # Check infinities as invalid
            arr = pd.to_numeric(non_null, errors="coerce")
            col_invalid = int(np.isinf(arr).sum()) if len(arr) else 0
            col_outliers = _compute_iqr_outliers(series)
        elif pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
            str_vals = non_null.astype(str)
            total_categorical_cells += len(str_vals)

            # Empty/whitespace-only strings count as invalid/missing
            empty_strings = int((str_vals.str.strip() == "").sum())
            col_invalid += empty_strings

            # Email format check if column name suggests email
            if "email" in str(col).lower():
                non_empty = str_vals[str_vals.str.strip() != ""]
                bad_emails = int((~non_empty.str.match(EMAIL_PATTERN)).sum())
                col_invalid += bad_emails

            # Consistency: leading/trailing spaces or mixed casing variants
            trimmed = str_vals.str.strip()
            ws_issues = int((str_vals != trimmed).sum())
            lower_groups = trimmed.groupby(trimmed.str.lower()).nunique()
            case_variants = lower_groups[lower_groups > 1].index
            case_issues = int(trimmed.str.lower().isin(case_variants).sum())
            col_inconsistent = ws_issues + case_issues

            # Type correctness: numeric strings stored in an object/string column
            numeric_like = pd.to_numeric(trimmed, errors="coerce").notna()
            if 0 < int(numeric_like.sum()) < len(trimmed):
                # Mixed numeric & text values in same column
                col_mistyped = min(
                    int(numeric_like.sum()), int((~numeric_like).sum())
                )
            elif len(trimmed) > 0 and int(numeric_like.sum()) == len(trimmed):
                col_mistyped = len(trimmed)

        total_invalid += col_invalid
        total_inconsistent += col_inconsistent
        total_mistyped += col_mistyped
        total_outliers += col_outliers

        col_completeness = round(100.0 * (1 - missing_count / max(1, row_count)), 2)
        col_validity = round(100.0 * (1 - col_invalid / max(1, row_count)), 2)
        col_score = round(
            max(0.0, min(100.0, (col_completeness * 0.6) + (col_validity * 0.4))),
            2,
        )

        column_metrics.append(
            {
                "column": str(col),
                "dtype": str(series.dtype),
                "missing_count": missing_count,
                "missing_pct": missing_pct,
                "invalid_count": col_invalid,
                "inconsistent_count": col_inconsistent,
                "outlier_count": col_outliers,
                "quality_score": col_score,
            }
        )

        if missing_count > 0:
            recommendations.append(
                {
                    "severity": "high" if missing_pct >= 15 else "medium",
                    "column": str(col),
                    "message": f"Impute or filter {missing_count} missing values in '{col}' ({missing_pct}%).",
                    "suggested_operation": "fill_missing_numeric"
                    if is_numeric
                    else "fill_missing_categorical",
                }
            )
        if col_inconsistent > 0:
            recommendations.append(
                {
                    "severity": "medium",
                    "column": str(col),
                    "message": f"Standardize text casing and whitespace in '{col}' ({col_inconsistent} affected values).",
                    "suggested_operation": "standardize_text",
                }
            )
        if col_outliers > 0:
            recommendations.append(
                {
                    "severity": "low",
                    "column": str(col),
                    "message": f"Review {col_outliers} statistical outliers (IQR) detected in '{col}'.",
                    "suggested_operation": "filter_rows",
                }
            )

    if duplicate_rows > 0:
        recommendations.insert(
            0,
            {
                "severity": "high",
                "column": "All Columns",
                "message": f"Remove {duplicate_rows} duplicate rows to improve dataset uniqueness.",
                "suggested_operation": "remove_duplicates",
            },
        )

    completeness_score = round(100.0 * (1 - total_missing / total_cells), 2)
    uniqueness_score = round(100.0 * (1 - duplicate_rows / max(1, row_count)), 2)
    validity_score = round(100.0 * (1 - total_invalid / total_cells), 2)
    consistency_score = round(
        100.0 * (1 - min(total_inconsistent, total_categorical_cells) / max(1, total_categorical_cells)),
        2,
    )
    type_correctness_score = round(100.0 * (1 - total_mistyped / total_cells), 2)

    overall_score = round(
        max(
            0.0,
            min(
                100.0,
                completeness_score * QUALITY_WEIGHTS["completeness"]
                + uniqueness_score * QUALITY_WEIGHTS["uniqueness"]
                + validity_score * QUALITY_WEIGHTS["validity"]
                + consistency_score * QUALITY_WEIGHTS["consistency"]
                + type_correctness_score * QUALITY_WEIGHTS["type_correctness"],
            ),
        ),
        2,
    )

    return {
        "overall_score": overall_score,
        "completeness_score": completeness_score,
        "uniqueness_score": uniqueness_score,
        "validity_score": validity_score,
        "consistency_score": consistency_score,
        "type_correctness_score": type_correctness_score,
        "missing_pct": round((total_missing / total_cells) * 100, 2),
        "duplicate_pct": round((duplicate_rows / max(1, row_count)) * 100, 2),
        "invalid_count": total_invalid,
        "outlier_count": total_outliers,
        "column_metrics": column_metrics,
        "recommendations": recommendations[:12],
        "scoring_explanation": {
            "weights": QUALITY_WEIGHTS,
            "formula": (
                "0.30*completeness + 0.20*uniqueness + 0.20*validity "
                "+ 0.15*consistency + 0.15*type_correctness"
            ),
        },
    }


def evaluate_validation_rules(
    df: pd.DataFrame,
    rules: list[dict[str, Any]],
    *,
    max_failing_samples: int = 20,
) -> dict[str, Any]:
    """
    Evaluate custom declarative validation rules against a DataFrame.
    Supported rule types: not_null, unique, numeric_range, string_length,
    regex, allowed_values, dtype, date_range, cross_column.
    """
    results: list[dict[str, Any]] = []
    total_rows = max(1, len(df))

    for rule in rules:
        rule_id = str(rule.get("id") or rule.get("name") or "rule")
        rule_type = str(rule.get("type") or "").lower()
        col = rule.get("column")
        passed_mask: pd.Series

        if rule_type == "cross_column":
            left_col = str(rule.get("left_column") or "")
            right_col = str(rule.get("right_column") or "")
            op = str(rule.get("operator") or "gte")
            if left_col not in df.columns or right_col not in df.columns:
                results.append({"id": rule_id, "type": rule_type, "passed": False, "error": "Missing column(s)"})
                continue
            lv = pd.to_numeric(df[left_col], errors="coerce")
            rv = pd.to_numeric(df[right_col], errors="coerce")
            if op == "gt":
                passed_mask = lv > rv
            elif op == "gte":
                passed_mask = lv >= rv
            elif op == "lt":
                passed_mask = lv < rv
            elif op == "lte":
                passed_mask = lv <= rv
            elif op == "eq":
                passed_mask = lv == rv
            elif op == "neq":
                passed_mask = lv != rv
            else:
                results.append({"id": rule_id, "type": rule_type, "passed": False, "error": f"Unsupported operator '{op}'"})
                continue
        else:
            if not col or col not in df.columns:
                results.append({"id": rule_id, "type": rule_type, "column": col, "passed": False, "error": f"Column '{col}' not found"})
                continue
            series = df[col]
            if rule_type == "not_null":
                passed_mask = series.notna() & (series.astype(str).str.strip() != "")
            elif rule_type == "unique":
                passed_mask = ~series.duplicated(keep=False)
            elif rule_type == "numeric_range":
                num = pd.to_numeric(series, errors="coerce")
                passed_mask = num.notna()
                if rule.get("min") is not None:
                    passed_mask &= num >= float(rule["min"])
                if rule.get("max") is not None:
                    passed_mask &= num <= float(rule["max"])
            elif rule_type == "string_length":
                lengths = series.fillna("").astype(str).str.len()
                passed_mask = series.notna()
                if rule.get("min") is not None:
                    passed_mask &= lengths >= int(rule["min"])
                if rule.get("max") is not None:
                    passed_mask &= lengths <= int(rule["max"])
            elif rule_type == "regex":
                pattern = str(rule.get("pattern") or "")
                try:
                    compiled = re.compile(pattern)
                except re.error as exc:
                    results.append({"id": rule_id, "type": rule_type, "column": col, "passed": False, "error": f"Invalid regex: {exc}"})
                    continue
                passed_mask = series.notna() & series.astype(str).str.match(compiled)
            elif rule_type == "allowed_values":
                allowed = set(rule.get("values") or [])
                passed_mask = series.isin(allowed)
            elif rule_type == "dtype":
                expected = str(rule.get("expected") or "numeric").lower()
                if expected == "numeric":
                    passed_mask = pd.to_numeric(series, errors="coerce").notna()
                elif expected == "datetime":
                    passed_mask = pd.to_datetime(series, errors="coerce", format="mixed").notna()
                elif expected == "boolean":
                    passed_mask = series.astype(str).str.lower().isin({"true", "false", "1", "0", "yes", "no"})
                else:
                    passed_mask = series.notna()
            elif rule_type == "date_range":
                dt = pd.to_datetime(series, errors="coerce", format="mixed")
                passed_mask = dt.notna()
                if rule.get("min_date"):
                    passed_mask &= dt >= pd.Timestamp(rule["min_date"])
                if rule.get("max_date"):
                    passed_mask &= dt <= pd.Timestamp(rule["max_date"])
            else:
                results.append({"id": rule_id, "type": rule_type, "column": col, "passed": False, "error": f"Unsupported rule type '{rule_type}'"})
                continue

        fail_mask = ~passed_mask.fillna(False)
        failing_indices = [int(i) for i in df.index[fail_mask].tolist()[:max_failing_samples]]
        fail_count = int(fail_mask.sum())
        pass_rate = round(100.0 * (1 - fail_count / total_rows), 2)
        results.append(
            {
                "id": rule_id,
                "type": rule_type,
                "column": col,
                "passed": fail_count == 0,
                "passed_count": int(len(df) - fail_count),
                "failed_count": fail_count,
                "pass_rate_pct": pass_rate,
                "failing_row_indices": failing_indices,
            }
        )

    passed_rules = sum(1 for r in results if r.get("passed"))
    return {
        "total_rules": len(results),
        "passed_rules": passed_rules,
        "failed_rules": len(results) - passed_rules,
        "results": results,
    }


def compare_quality_scores(
    before: dict[str, Any], after: dict[str, Any]
) -> dict[str, Any]:
    """Compute transparent per-dimension score deltas between two quality assessments."""
    keys = [
        "overall_score",
        "completeness_score",
        "uniqueness_score",
        "validity_score",
        "consistency_score",
        "type_correctness_score",
    ]
    return {
        k: round(float(after.get(k, 0.0)) - float(before.get(k, 0.0)), 2)
        for k in keys
    }

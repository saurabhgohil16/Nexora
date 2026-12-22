from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.analytics.dataset_profiler import _read_dataframe, _to_json_scalar


def compute_eda_report(file_path: Path, file_format: str) -> dict[str, Any]:
    """Compute comprehensive numerical, categorical, missing, correlation, and distribution statistics."""
    df = _read_dataframe(file_path, file_format)
    row_count, col_count = df.shape

    numeric_cols = [
        str(c)
        for c in df.columns
        if pd.api.types.is_numeric_dtype(df[c]) and not pd.api.types.is_bool_dtype(df[c])
    ]
    categorical_cols = [str(c) for c in df.columns if str(c) not in numeric_cols]

    # 1. Numerical statistics & distributions
    numerical_stats: list[dict[str, Any]] = []
    histograms: dict[str, list[dict[str, Any]]] = {}
    box_plots: list[dict[str, Any]] = []
    outlier_summaries: list[dict[str, Any]] = []

    for col in numeric_cols:
        series = pd.to_numeric(df[col], errors="coerce")
        clean = series.dropna()
        missing_count = int(series.isna().sum())

        if clean.empty:
            continue

        q1 = float(clean.quantile(0.25))
        median = float(clean.quantile(0.50))
        q3 = float(clean.quantile(0.75))
        iqr = q3 - q1
        lower_fence = q1 - 1.5 * iqr
        upper_fence = q3 + 1.5 * iqr
        outliers = clean[(clean < lower_fence) | (clean > upper_fence)]

        modes = clean.mode()
        mode_val = float(modes.iloc[0]) if not modes.empty else None
        variance = float(clean.var(ddof=1)) if len(clean) > 1 else 0.0
        std_dev = float(clean.std(ddof=1)) if len(clean) > 1 else 0.0

        numerical_stats.append(
            {
                "column": col,
                "count": int(len(clean)),
                "missing_count": missing_count,
                "missing_pct": round((missing_count / max(1, row_count)) * 100, 2),
                "cardinality_ratio": round(int(clean.nunique()) / max(1, int(len(clean))), 4),
                "mean": round(float(clean.mean()), 4),
                "median": round(median, 4),
                "mode": round(mode_val, 4) if mode_val is not None else None,
                "min": round(float(clean.min()), 4),
                "max": round(float(clean.max()), 4),
                "variance": round(variance, 4),
                "std_dev": round(std_dev, 4),
                "p5": round(float(clean.quantile(0.05)), 4),
                "q1": round(q1, 4),
                "q3": round(q3, 4),
                "p95": round(float(clean.quantile(0.95)), 4),
                "iqr": round(iqr, 4),
                "skewness": _to_json_scalar(clean.skew()) if len(clean) >= 3 else None,
                "kurtosis": _to_json_scalar(clean.kurt()) if len(clean) >= 4 else None,
            }
        )

        # Histogram (10 bins)
        counts, bin_edges = np.histogram(clean.to_numpy(dtype=float), bins=10)
        histograms[col] = [
            {
                "bin_label": f"{round(float(bin_edges[i]), 2)}–{round(float(bin_edges[i + 1]), 2)}",
                "bin_start": round(float(bin_edges[i]), 4),
                "bin_end": round(float(bin_edges[i + 1]), 4),
                "count": int(counts[i]),
            }
            for i in range(len(counts))
        ]

        box_plots.append(
            {
                "column": col,
                "min": round(float(clean.min()), 4),
                "q1": round(q1, 4),
                "median": round(median, 4),
                "q3": round(q3, 4),
                "max": round(float(clean.max()), 4),
                "iqr": round(iqr, 4),
                "outlier_count": int(len(outliers)),
            }
        )

        outlier_summaries.append(
            {
                "column": col,
                "outlier_count": int(len(outliers)),
                "lower_fence": round(lower_fence, 4),
                "upper_fence": round(upper_fence, 4),
                "sample_outliers": [round(float(v), 4) for v in outliers.head(5).tolist()],
            }
        )

    # 2. Categorical statistics
    categorical_stats: list[dict[str, Any]] = []
    for col in categorical_cols:
        series = df[col]
        missing_count = int(series.isna().sum())
        clean = series.dropna().astype(str)
        vc = clean.value_counts()
        total_non_null = max(1, int(len(clean)))
        top_categories = [
            {
                "value": str(val),
                "count": int(cnt),
                "percentage": round((int(cnt) / total_non_null) * 100, 2),
            }
            for val, cnt in vc.head(10).items()
        ]
        categorical_stats.append(
            {
                "column": col,
                "unique_count": int(clean.nunique()),
                "missing_count": missing_count,
                "most_frequent": top_categories[0]["value"] if top_categories else None,
                "top_categories": top_categories,
            }
        )

    # 3. Missing values breakdown
    total_cells = max(1, int(row_count * col_count))
    total_missing = int(df.isna().sum().sum())
    column_missing = [
        {
            "column": str(col),
            "missing_count": int(df[col].isna().sum()),
            "missing_pct": round((int(df[col].isna().sum()) / max(1, row_count)) * 100, 2),
        }
        for col in df.columns
    ]

    # 4. Pearson & Spearman correlation matrices
    def _corr_matrix(method: str) -> dict[str, Any]:
        if len(numeric_cols) < 2:
            return {"columns": numeric_cols, "matrix": []}
        corr_df = df[numeric_cols].corr(method=method)
        matrix = [
            [_to_json_scalar(corr_df.iloc[r, c]) for c in range(len(numeric_cols))]
            for r in range(len(numeric_cols))
        ]
        return {"columns": numeric_cols, "matrix": matrix}

    pearson_corr = _corr_matrix("pearson")
    spearman_corr = _corr_matrix("spearman")

    # 5. Multicollinearity pairs (|r| >= 0.85)
    multicollinearity_pairs: list[dict[str, Any]] = []
    p_cols = pearson_corr["columns"]
    p_mat = pearson_corr["matrix"]
    for i in range(len(p_cols)):
        for j in range(i + 1, len(p_cols)):
            r_val = p_mat[i][j]
            if r_val is not None and abs(float(r_val)) >= 0.85:
                multicollinearity_pairs.append(
                    {
                        "column_a": p_cols[i],
                        "column_b": p_cols[j],
                        "pearson_r": float(r_val),
                    }
                )

    # 6. Class imbalance indicators for low-cardinality categoricals
    class_imbalance: list[dict[str, Any]] = []
    for cs in categorical_stats:
        top = cs["top_categories"]
        if 2 <= cs["unique_count"] <= 20 and len(top) >= 2:
            major_pct = float(top[0]["percentage"])
            minor_pct = float(top[-1]["percentage"])
            ratio = round(major_pct / max(0.01, minor_pct), 2)
            if major_pct >= 75.0:
                class_imbalance.append(
                    {
                        "column": cs["column"],
                        "dominant_value": top[0]["value"],
                        "dominant_pct": major_pct,
                        "minority_value": top[-1]["value"],
                        "minority_pct": minor_pct,
                        "imbalance_ratio": ratio,
                    }
                )

    # 7. Evidence-based automated insights (every insight cites measured metrics)
    insights: list[dict[str, Any]] = []
    for m in column_missing:
        if m["missing_pct"] >= 15.0:
            insights.append(
                {
                    "type": "missing_data",
                    "severity": "high" if m["missing_pct"] >= 40.0 else "medium",
                    "column": m["column"],
                    "metric": m["missing_pct"],
                    "message": f"'{m['column']}' has {m['missing_pct']}% missing values ({m['missing_count']} rows).",
                }
            )
    for ns in numerical_stats:
        sk = ns.get("skewness")
        if sk is not None and abs(float(sk)) >= 1.5:
            direction = "right" if float(sk) > 0 else "left"
            insights.append(
                {
                    "type": "skewed_distribution",
                    "severity": "low",
                    "column": ns["column"],
                    "metric": float(sk),
                    "message": f"'{ns['column']}' is strongly {direction}-skewed (skewness={sk}).",
                }
            )
    for osum in outlier_summaries:
        if osum["outlier_count"] > 0:
            pct = round((osum["outlier_count"] / max(1, row_count)) * 100, 2)
            insights.append(
                {
                    "type": "outliers",
                    "severity": "medium" if pct >= 5.0 else "low",
                    "column": osum["column"],
                    "metric": osum["outlier_count"],
                    "message": f"'{osum['column']}' contains {osum['outlier_count']} IQR outliers ({pct}% of rows).",
                }
            )
    for pair in multicollinearity_pairs[:5]:
        insights.append(
            {
                "type": "multicollinearity",
                "severity": "medium",
                "column": f"{pair['column_a']}, {pair['column_b']}",
                "metric": pair["pearson_r"],
                "message": f"Strong correlation between '{pair['column_a']}' and '{pair['column_b']}' (r={pair['pearson_r']}).",
            }
        )
    for imb in class_imbalance[:5]:
        insights.append(
            {
                "type": "class_imbalance",
                "severity": "medium",
                "column": imb["column"],
                "metric": imb["dominant_pct"],
                "message": f"'{imb['column']}' is dominated by '{imb['dominant_value']}' ({imb['dominant_pct']}%).",
            }
        )

    return {
        "summary": {
            "row_count": int(row_count),
            "column_count": int(col_count),
            "numeric_columns": len(numeric_cols),
            "categorical_columns": len(categorical_cols),
            "total_missing": total_missing,
            "missing_pct": round((total_missing / total_cells) * 100, 2),
        },
        "numerical_stats": numerical_stats,
        "categorical_stats": categorical_stats,
        "missing_values": column_missing,
        "correlations": {
            "pearson": pearson_corr,
            "spearman": spearman_corr,
        },
        "multicollinearity_pairs": multicollinearity_pairs,
        "class_imbalance": class_imbalance,
        "insights": insights,
        "distributions": {
            "histograms": histograms,
            "box_plots": box_plots,
            "outlier_summaries": outlier_summaries,
        },
    }

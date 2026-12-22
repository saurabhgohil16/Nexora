from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.analytics.cleaning_engine import CleaningConfigError, _build_condition_mask
from app.analytics.dataset_profiler import _read_dataframe, _to_json_scalar


class ChartConfigError(ValueError):
    """Raised when a chart configuration is incompatible with the dataset."""


def _is_numeric(series: pd.Series) -> bool:
    return bool(pd.api.types.is_numeric_dtype(series)) and not bool(
        pd.api.types.is_bool_dtype(series)
    )


def compute_chart_data(
    file_path: Path,
    file_format: str,
    *,
    chart_type: str,
    config: dict[str, Any],
) -> dict[str, Any]:
    """Validate chart configuration and compute chart-ready data from the dataset."""
    df = _read_dataframe(file_path, file_format)

    # Apply optional filters
    filters = config.get("filters") or []
    for f in filters:
        col = f.get("column")
        op = f.get("operator", "not_null")
        val = f.get("value")
        if col:
            try:
                mask = _build_condition_mask(df, col, op, val)
                df = df.loc[mask]
            except CleaningConfigError as exc:
                raise ChartConfigError(str(exc)) from exc

    if df.empty:
        return {"chart_type": chart_type, "data": [], "meta": {"total_points": 0}}

    x_axis = config.get("x_axis")
    y_axis = config.get("y_axis")
    aggregation = config.get("aggregation", "count")

    if chart_type == "heatmap":
        num_cols = [str(c) for c in df.columns if _is_numeric(df[c])]
        if len(num_cols) < 2:
            raise ChartConfigError(
                "Correlation heatmap requires at least 2 numeric columns."
            )
        corr_df = df[num_cols].corr(method="pearson")
        matrix = [
            [_to_json_scalar(corr_df.iloc[r, c]) for c in range(len(num_cols))]
            for r in range(len(num_cols))
        ]
        return {
            "chart_type": "heatmap",
            "data": [],
            "heatmap": {"columns": num_cols, "matrix": matrix},
            "meta": {"total_points": len(num_cols)},
        }

    if not x_axis or x_axis not in df.columns:
        raise ChartConfigError("Please select a valid X-axis column.")

    if chart_type == "histogram":
        if not _is_numeric(df[x_axis]):
            raise ChartConfigError(
                f"Histogram requires a numeric column ('{x_axis}' is not numeric)."
            )
        clean = pd.to_numeric(df[x_axis], errors="coerce").dropna()
        if clean.empty:
            return {"chart_type": "histogram", "data": [], "meta": {"total_points": 0}}
        counts, edges = np.histogram(clean.to_numpy(dtype=float), bins=12)
        points = [
            {
                "x": f"{round(float(edges[i]), 2)}–{round(float(edges[i + 1]), 2)}",
                "y": int(counts[i]),
            }
            for i in range(len(counts))
        ]
        return {
            "chart_type": "histogram",
            "data": points,
            "meta": {"total_points": len(points)},
        }

    if chart_type == "scatter":
        if not y_axis or y_axis not in df.columns:
            raise ChartConfigError("Scatter plot requires a valid Y-axis column.")
        if not _is_numeric(df[x_axis]) or not _is_numeric(df[y_axis]):
            raise ChartConfigError(
                "Scatter plot requires both X-axis and Y-axis to be numeric."
            )
        pair_df = df[[x_axis, y_axis]].dropna()
        total_rows = int(len(pair_df))
        sampled = False
        if total_rows > 500:
            pair_df = pair_df.sample(n=500, random_state=42)
            sampled = True
        points = [
            {"x": _to_json_scalar(r[x_axis]), "y": _to_json_scalar(r[y_axis])}
            for r in pair_df.to_dict(orient="records")
        ]
        return {
            "chart_type": "scatter",
            "data": points,
            "meta": {
                "total_points": len(points),
                "total_rows": total_rows,
                "sampled": sampled,
            },
        }

    if chart_type == "boxplot":
        if not _is_numeric(df[x_axis]):
            raise ChartConfigError(
                f"Box plot requires a numeric column ('{x_axis}' is not numeric)."
            )
        clean = pd.to_numeric(df[x_axis], errors="coerce").dropna()
        if clean.empty:
            return {"chart_type": "boxplot", "data": [], "meta": {"total_points": 0}}
        q1 = float(clean.quantile(0.25))
        median = float(clean.quantile(0.50))
        q3 = float(clean.quantile(0.75))
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        outliers = clean[(clean < lower) | (clean > upper)]
        return {
            "chart_type": "boxplot",
            "data": [
                {
                    "x": x_axis,
                    "min": round(float(clean.min()), 4),
                    "q1": round(q1, 4),
                    "median": round(median, 4),
                    "q3": round(q3, 4),
                    "max": round(float(clean.max()), 4),
                    "iqr": round(iqr, 4),
                    "outlier_count": int(len(outliers)),
                }
            ],
            "meta": {"total_points": 1, "total_rows": int(len(clean))},
        }

    if chart_type == "stacked_bar":
        group_by = config.get("group_by")
        if not group_by or group_by not in df.columns:
            raise ChartConfigError("Stacked bar chart requires a valid group_by column.")
        pivot_df = df.dropna(subset=[x_axis, group_by]).copy()
        if pivot_df.empty:
            return {"chart_type": "stacked_bar", "data": [], "meta": {"total_points": 0}}
        if aggregation == "count":
            ct = pd.crosstab(pivot_df[x_axis], pivot_df[group_by])
        else:
            if not y_axis or y_axis not in df.columns or not _is_numeric(df[y_axis]):
                raise ChartConfigError("Stacked bar aggregation requires a numeric Y-axis.")
            agg_map = {"sum": "sum", "avg": "mean", "min": "min", "max": "max"}
            if aggregation not in agg_map:
                raise ChartConfigError(f"Unsupported aggregation: {aggregation}")
            ct = pd.pivot_table(
                pivot_df,
                index=x_axis,
                columns=group_by,
                values=y_axis,
                aggfunc=agg_map[aggregation],
                fill_value=0,
            )
        ct = ct.head(30)
        series_keys = [str(c) for c in ct.columns[:12]]
        rows = [
            {
                "x": str(_to_json_scalar(idx)),
                **{sk: _to_json_scalar(ct.loc[idx, col]) for col, sk in zip(ct.columns[:12], series_keys)},
            }
            for idx in ct.index
        ]
        return {
            "chart_type": "stacked_bar",
            "data": rows,
            "meta": {"total_points": len(rows), "series_keys": series_keys},
        }

    # bar, line, area, pie, donut
    if aggregation != "count":
        if not y_axis or y_axis not in df.columns:
            raise ChartConfigError(
                f"Aggregation '{aggregation}' requires a Y-axis column."
            )
        if not _is_numeric(df[y_axis]):
            raise ChartConfigError(
                f"Aggregation '{aggregation}' requires a numeric Y-axis ('{y_axis}' is not numeric)."
            )

    clean_df = df.dropna(subset=[x_axis]).copy()
    if clean_df.empty:
        return {"chart_type": chart_type, "data": [], "meta": {"total_points": 0}}

    grouped = clean_df.groupby(x_axis, dropna=True)
    if aggregation == "count":
        agg_series = grouped.size()
    elif aggregation == "sum":
        agg_series = grouped[y_axis].sum()
    elif aggregation == "avg":
        agg_series = grouped[y_axis].mean()
    elif aggregation == "min":
        agg_series = grouped[y_axis].min()
    elif aggregation == "max":
        agg_series = grouped[y_axis].max()
    else:
        raise ChartConfigError(f"Unsupported aggregation: {aggregation}")

    limit = 12 if chart_type in ("pie", "donut") else 50
    sort_dir = str(config.get("sort_dir", "desc")).lower()
    ascending = sort_dir == "asc"
    if chart_type in ("bar", "pie", "donut"):
        agg_series = agg_series.sort_values(ascending=ascending).head(limit)
    else:
        agg_series = agg_series.head(limit)

    points = [
        {"x": str(_to_json_scalar(idx)), "y": _to_json_scalar(val)}
        for idx, val in agg_series.items()
    ]
    return {
        "chart_type": chart_type,
        "data": points,
        "meta": {"total_points": len(points)},
    }

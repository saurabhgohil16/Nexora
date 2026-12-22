from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.core.config import settings


class DatasetValidationError(ValueError):
    """Raised when a dataset is malformed or exceeds structural limits."""


def _read_dataframe(file_path: Path, file_format: str) -> pd.DataFrame:
    fmt = file_format.lower().lstrip(".")
    try:
        if fmt == "csv":
            try:
                return pd.read_csv(file_path, low_memory=False)
            except UnicodeDecodeError:
                return pd.read_csv(file_path, encoding="latin-1", low_memory=False)
        if fmt == "xlsx":
            return pd.read_excel(file_path, engine="openpyxl")
        if fmt == "xls":
            return pd.read_excel(file_path, engine="xlrd")
        if fmt == "json":
            return pd.read_json(file_path)
        if fmt == "jsonl":
            return pd.read_json(file_path, lines=True)
        if fmt == "parquet":
            try:
                return pd.read_parquet(file_path)
            except ImportError as exc:
                raise DatasetValidationError(
                    "Parquet support requires pyarrow or fastparquet to be installed."
                ) from exc
    except DatasetValidationError:
        raise
    except Exception as exc:
        raise DatasetValidationError(
            f"Unable to parse {fmt.upper()} file: {exc}"
        ) from exc

    raise DatasetValidationError(f"Unsupported format: {file_format}")


def _looks_like_datetime(series: pd.Series) -> bool:
    """Detect ISO/standard date strings stored in object columns without mutating source data."""
    if not (pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series)):
        return False
    sample = series.dropna().astype(str).str.strip()
    if sample.empty:
        return False
    sample = sample[sample != ""].head(64)
    if len(sample) < 3:
        return False
    # Reject pure numbers so integers/floats stored as text are not misclassified as epoch dates
    if pd.to_numeric(sample, errors="coerce").notna().mean() >= 0.8:
        return False
    parsed = pd.to_datetime(sample, errors="coerce", format="mixed")
    return float(parsed.notna().mean()) >= 0.85


def _to_json_scalar(value: Any) -> Any:
    if value is None or pd.isna(value):
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        if np.isnan(value) or np.isinf(value):
            return None
        return round(float(value), 4)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, (pd.Timestamp,)):
        return value.isoformat()
    return str(value) if not isinstance(value, (int, float, bool, str)) else value


def profile_dataset(file_path: Path, file_format: str) -> dict[str, Any]:
    """Parse and profile a dataset, enforcing row and column limits."""
    df = _read_dataframe(file_path, file_format)

    row_count, col_count = df.shape
    if col_count == 0 or row_count == 0:
        raise DatasetValidationError(
            "Dataset must contain at least 1 column and 1 row."
        )
    if col_count > settings.DATASET_MAX_COLUMNS:
        raise DatasetValidationError(
            f"Dataset has {col_count} columns, exceeding limit of {settings.DATASET_MAX_COLUMNS}."
        )
    if row_count > settings.DATASET_MAX_ROWS:
        raise DatasetValidationError(
            f"Dataset has {row_count} rows, exceeding limit of {settings.DATASET_MAX_ROWS}."
        )

    columns_schema: list[dict[str, Any]] = []
    total_missing = 0

    for col in df.columns:
        series = df[col]
        missing_count = int(series.isna().sum())
        total_missing += missing_count
        missing_pct = round((missing_count / row_count) * 100, 2)
        unique_count = int(series.nunique(dropna=True))

        is_numeric = bool(pd.api.types.is_numeric_dtype(series))
        is_datetime = bool(pd.api.types.is_datetime64_any_dtype(series))
        is_bool = bool(pd.api.types.is_bool_dtype(series))

        if is_bool:
            semantic_type = "boolean"
        elif is_numeric:
            semantic_type = "numeric"
        elif is_datetime or _looks_like_datetime(series):
            semantic_type = "datetime"
        else:
            semantic_type = "categorical"

        samples = [_to_json_scalar(v) for v in series.dropna().head(3).tolist()]

        col_info: dict[str, Any] = {
            "name": str(col),
            "dtype": str(series.dtype),
            "semantic_type": semantic_type,
            "nullable": missing_count > 0,
            "missing_count": missing_count,
            "missing_pct": missing_pct,
            "unique_count": unique_count,
            "sample_values": samples,
        }

        if is_numeric and not is_bool and series.notna().any():
            col_info["min"] = _to_json_scalar(series.min())
            col_info["max"] = _to_json_scalar(series.max())
            col_info["mean"] = _to_json_scalar(series.mean())

        columns_schema.append(col_info)

    total_cells = int(row_count * col_count)
    summary = {
        "total_cells": total_cells,
        "total_missing": int(total_missing),
        "missing_pct": round((total_missing / total_cells) * 100, 2)
        if total_cells
        else 0.0,
        "duplicate_rows": int(df.duplicated().sum()),
        "memory_bytes": int(df.memory_usage(deep=True).sum()),
    }

    return {
        "row_count": int(row_count),
        "column_count": int(col_count),
        "schema_json": columns_schema,
        "profiling_summary": summary,
    }


def read_dataset_preview(
    file_path: Path,
    file_format: str,
    *,
    page: int = 1,
    page_size: int = 25,
) -> dict[str, Any]:
    """Read a paginated slice of rows without loading the full dataset into memory when possible."""
    start = (page - 1) * page_size

    if file_format == "csv":
        try:
            slice_df = pd.read_csv(
                file_path,
                skiprows=range(1, start + 1) if start > 0 else None,
                nrows=page_size,
                low_memory=False,
            )
        except UnicodeDecodeError:
            slice_df = pd.read_csv(
                file_path,
                encoding="latin-1",
                skiprows=range(1, start + 1) if start > 0 else None,
                nrows=page_size,
                low_memory=False,
            )
    else:
        engine = "openpyxl" if file_format == "xlsx" else "xlrd"
        full_slice = pd.read_excel(
            file_path,
            engine=engine,
            nrows=start + page_size,
        )
        slice_df = full_slice.iloc[start : start + page_size]

    columns = [str(c) for c in slice_df.columns]
    rows: list[dict[str, Any]] = []
    for idx, record in enumerate(slice_df.to_dict(orient="records"), start=start + 1):
        clean_row = {
            str(k): _to_json_scalar(v) for k, v in record.items()
        }
        rows.append({"__row_number": idx, "data": clean_row})

    return {
        "columns": columns,
        "rows": rows,
        "page": page,
        "page_size": page_size,
    }


def profile_large_csv_chunked(
    file_path: Path,
    *,
    chunk_size: int = 25_000,
) -> dict[str, Any]:
    """Stream-profile a large CSV in bounded memory chunks without loading all rows at once."""
    row_count = 0
    columns: list[str] = []
    missing_counts: dict[str, int] = {}
    numeric_stats: dict[str, dict[str, float]] = {}

    for chunk in pd.read_csv(file_path, chunksize=chunk_size, low_memory=False):
        if not columns:
            columns = [str(c) for c in chunk.columns]
            missing_counts = {c: 0 for c in columns}
        row_count += len(chunk)
        for col in columns:
            series = chunk[col]
            missing_counts[col] += int(series.isna().sum())
            if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
                clean = series.dropna()
                if not clean.empty:
                    st = numeric_stats.setdefault(
                        col, {"count": 0.0, "sum": 0.0, "min": float(clean.min()), "max": float(clean.max())}
                    )
                    st["count"] += float(len(clean))
                    st["sum"] += float(clean.sum())
                    st["min"] = min(st["min"], float(clean.min()))
                    st["max"] = max(st["max"], float(clean.max()))

    col_summary: list[dict[str, Any]] = []
    total_missing = 0
    for col in columns:
        miss = missing_counts[col]
        total_missing += miss
        entry: dict[str, Any] = {
            "name": col,
            "missing_count": miss,
            "missing_pct": round((miss / max(1, row_count)) * 100, 2),
        }
        if col in numeric_stats and numeric_stats[col]["count"] > 0:
            st = numeric_stats[col]
            entry["min"] = round(st["min"], 4)
            entry["max"] = round(st["max"], 4)
            entry["mean"] = round(st["sum"] / st["count"], 4)
        col_summary.append(entry)

    total_cells = max(1, row_count * len(columns))
    return {
        "row_count": row_count,
        "column_count": len(columns),
        "chunk_size": chunk_size,
        "total_missing": total_missing,
        "missing_pct": round((total_missing / total_cells) * 100, 2),
        "columns": col_summary,
    }

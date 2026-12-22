import ast
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.analytics.dataset_profiler import _read_dataframe, _to_json_scalar


_SAFE_BINOPS = {
    ast.Add: lambda a, b: a + b,
    ast.Sub: lambda a, b: a - b,
    ast.Mult: lambda a, b: a * b,
    ast.Div: lambda a, b: a / b,
    ast.FloorDiv: lambda a, b: a // b,
    ast.Mod: lambda a, b: a % b,
    ast.Pow: lambda a, b: a**b,
}
_SAFE_UNARYOPS = {
    ast.UAdd: lambda a: +a,
    ast.USub: lambda a: -a,
}
_SAFE_FUNCS = {
    "abs": lambda x: x.abs() if isinstance(x, pd.Series) else abs(x),
    "round": lambda x, n=0: x.round(int(n)) if isinstance(x, pd.Series) else round(x, int(n)),
    "sqrt": lambda x: np.sqrt(x),
    "log1p": lambda x: np.log1p(x),
    "clip": lambda x, lo, hi: x.clip(lower=lo, upper=hi) if isinstance(x, pd.Series) else min(max(x, lo), hi),
}


def _safe_eval_formula(df: pd.DataFrame, expression: str) -> pd.Series:
    """Safely evaluate a restricted arithmetic expression over DataFrame columns via AST."""
    if not expression or not expression.strip():
        raise CleaningConfigError("Formula expression cannot be empty.")
    try:
        tree = ast.parse(expression.strip(), mode="eval")
    except SyntaxError as exc:
        raise CleaningConfigError(f"Invalid formula syntax: {exc.msg}") from exc

    def _eval_node(node: ast.AST) -> Any:
        if isinstance(node, ast.Expression):
            return _eval_node(node.body)
        if isinstance(node, ast.Constant):
            if isinstance(node.value, (int, float)):
                return node.value
            raise CleaningConfigError("Only numeric constants are allowed in formulas.")
        if isinstance(node, ast.Name):
            if node.id.startswith("_"):
                raise CleaningConfigError(f"Disallowed identifier '{node.id}'.")
            if node.id not in df.columns:
                raise CleaningConfigError(f"Unknown column '{node.id}' in formula.")
            return pd.to_numeric(df[node.id], errors="coerce")
        if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_BINOPS:
            left = _eval_node(node.left)
            right = _eval_node(node.right)
            return _SAFE_BINOPS[type(node.op)](left, right)
        if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_UNARYOPS:
            return _SAFE_UNARYOPS[type(node.op)](_eval_node(node.operand))
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            fn_name = node.func.id
            if fn_name not in _SAFE_FUNCS or node.keywords:
                raise CleaningConfigError(f"Disallowed function '{fn_name}' in formula.")
            args = [_eval_node(a) for a in node.args]
            return _SAFE_FUNCS[fn_name](*args)
        raise CleaningConfigError(f"Disallowed expression element: {type(node).__name__}")

    result = _eval_node(tree)
    if isinstance(result, pd.Series):
        return result
    return pd.Series([result] * len(df), index=df.index)


class CleaningConfigError(ValueError):
    """Raised when a cleaning operation configuration is invalid."""


def _require_columns(df: pd.DataFrame, cols: list[str]) -> list[str]:
    if not cols:
        raise CleaningConfigError("At least one column must be selected.")
    missing = [c for c in cols if c not in df.columns]
    if missing:
        raise CleaningConfigError(f"Unknown columns: {', '.join(missing)}")
    return cols


def _build_condition_mask(
    df: pd.DataFrame, column: str, operator: str, value: Any
) -> pd.Series:
    _require_columns(df, [column])
    series = df[column]

    if operator == "not_null":
        return series.notna()
    if operator == "is_null":
        return series.isna()
    if operator == "contains":
        return series.astype(str).str.contains(str(value or ""), case=False, na=False)

    # Numeric or equality comparisons
    if operator in {"gt", "gte", "lt", "lte"}:
        num_series = pd.to_numeric(series, errors="coerce")
        try:
            num_val = float(value)
        except (TypeError, ValueError) as exc:
            raise CleaningConfigError(
                f"Operator '{operator}' requires a numeric value."
            ) from exc
        if operator == "gt":
            return num_series > num_val
        if operator == "gte":
            return num_series >= num_val
        if operator == "lt":
            return num_series < num_val
        return num_series <= num_val

    if operator == "eq":
        if pd.api.types.is_numeric_dtype(series):
            try:
                return series == float(value)
            except (TypeError, ValueError):
                return pd.Series(False, index=df.index)
        return series.astype(str) == str(value)

    if operator == "neq":
        if pd.api.types.is_numeric_dtype(series):
            try:
                return series != float(value)
            except (TypeError, ValueError):
                return pd.Series(True, index=df.index)
        return series.astype(str) != str(value)

    raise CleaningConfigError(f"Unsupported filter operator: {operator}")


def execute_cleaning_operation(
    df: pd.DataFrame,
    operation_name: str,
    parameters: dict[str, Any],
) -> tuple[pd.DataFrame, list[str], int]:
    """
    Execute one of the 12 supported cleaning operations on a DataFrame copy.
    Returns: (transformed_df, affected_columns, affected_rows_count)
    """
    out = df.copy()

    if operation_name == "detect_missing":
        cols = parameters.get("columns") or list(out.columns)
        _require_columns(out, cols)
        rows_with_missing = int(out[cols].isna().any(axis=1).sum())
        return out, cols, rows_with_missing

    if operation_name == "fill_missing_numeric":
        col = parameters.get("column")
        strategy = parameters.get("strategy", "median")
        _require_columns(out, [col])
        numeric_col = pd.to_numeric(out[col], errors="coerce")
        missing_mask = numeric_col.isna()
        affected = int(missing_mask.sum())

        if strategy == "ffill":
            out[col] = numeric_col.ffill()
            return out, [col], affected
        if strategy == "bfill":
            out[col] = numeric_col.bfill()
            return out, [col], affected
        if strategy == "mean":
            fill_val = float(numeric_col.mean()) if numeric_col.notna().any() else 0.0
        elif strategy == "median":
            fill_val = float(numeric_col.median()) if numeric_col.notna().any() else 0.0
        elif strategy == "mode":
            modes = numeric_col.dropna().mode()
            fill_val = float(modes.iloc[0]) if not modes.empty else 0.0
        elif strategy == "zero":
            fill_val = 0.0
        elif strategy == "constant":
            try:
                fill_val = float(parameters.get("fill_value", 0))
            except (TypeError, ValueError) as exc:
                raise CleaningConfigError("Constant fill_value must be numeric.") from exc
        else:
            raise CleaningConfigError(f"Unsupported numeric fill strategy: {strategy}")

        out[col] = numeric_col.fillna(fill_val)
        return out, [col], affected

    if operation_name == "fill_missing_categorical":
        col = parameters.get("column")
        strategy = parameters.get("strategy", "mode")
        _require_columns(out, [col])
        missing_mask = out[col].isna() | (out[col].astype(str).str.strip() == "")
        affected = int(missing_mask.sum())

        if strategy == "ffill":
            out[col] = out[col].replace(r"^\s*$", np.nan, regex=True).ffill()
            return out, [col], affected
        if strategy == "bfill":
            out[col] = out[col].replace(r"^\s*$", np.nan, regex=True).bfill()
            return out, [col], affected
        if strategy == "mode":
            non_empty = out[col].dropna()
            modes = non_empty.mode()
            fill_val = str(modes.iloc[0]) if not modes.empty else "unknown"
        elif strategy == "constant":
            fill_val = str(parameters.get("fill_value", "unknown"))
        else:
            raise CleaningConfigError(
                f"Unsupported categorical fill strategy: {strategy}"
            )

        out.loc[missing_mask, col] = fill_val
        return out, [col], affected

    if operation_name == "remove_duplicates":
        subset = parameters.get("subset") or None
        keep_opt = parameters.get("keep", "first")
        if subset:
            _require_columns(out, subset)
        keep: str | bool = False if keep_opt == "none" else keep_opt
        if keep not in ("first", "last", False):
            raise CleaningConfigError("keep must be 'first', 'last', or 'none'.")
        before = len(out)
        out = out.drop_duplicates(subset=subset, keep=keep).reset_index(drop=True)
        affected = before - len(out)
        return out, subset or list(df.columns), affected

    if operation_name == "rename_columns":
        mapping: dict[str, str] = parameters.get("mapping") or {}
        if not mapping:
            raise CleaningConfigError("Provide at least one column rename mapping.")
        _require_columns(out, list(mapping.keys()))
        new_names = [mapping.get(c, c).strip() for c in out.columns]
        if any(not n for n in new_names):
            raise CleaningConfigError("Column names cannot be empty.")
        if len(set(new_names)) != len(new_names):
            raise CleaningConfigError("Rename mapping produces duplicate column names.")
        out = out.rename(columns={k: v.strip() for k, v in mapping.items()})
        return out, list(mapping.keys()), len(out)

    if operation_name == "delete_columns":
        cols = _require_columns(out, parameters.get("columns") or [])
        if len(cols) >= len(out.columns):
            raise CleaningConfigError("Cannot delete all columns from a dataset.")
        out = out.drop(columns=cols)
        return out, cols, len(out)

    if operation_name == "convert_dtype":
        col = parameters.get("column")
        target_type = parameters.get("target_type")
        _require_columns(out, [col])
        before_nulls = int(out[col].isna().sum())
        if target_type == "int":
            out[col] = pd.to_numeric(out[col], errors="coerce").round().astype("Int64")
        elif target_type == "float":
            out[col] = pd.to_numeric(out[col], errors="coerce").astype("float64")
        elif target_type == "string":
            out[col] = out[col].astype("string")
        elif target_type == "boolean":
            truthy = {"true", "1", "yes", "y", "t"}
            falsy = {"false", "0", "no", "n", "f"}
            def _to_bool(v: Any) -> Any:
                if pd.isna(v):
                    return pd.NA
                s = str(v).strip().lower()
                if s in truthy:
                    return True
                if s in falsy:
                    return False
                return pd.NA
            out[col] = out[col].map(_to_bool).astype("boolean")
        elif target_type == "datetime":
            out[col] = pd.to_datetime(out[col], errors="coerce")
        else:
            raise CleaningConfigError(f"Unsupported target_type: {target_type}")
        after_nulls = int(out[col].isna().sum())
        affected = len(out) - max(0, after_nulls - before_nulls)
        return out, [col], affected

    if operation_name == "filter_rows":
        col = parameters.get("column")
        operator = parameters.get("operator", "not_null")
        value = parameters.get("value")
        mask = _build_condition_mask(out, col, operator, value)
        before = len(out)
        out = out.loc[mask].reset_index(drop=True)
        return out, [col], before - len(out)

    if operation_name == "remove_unwanted_records":
        mode = parameters.get("mode", "condition")
        if mode == "all_null_rows":
            before = len(out)
            out = out.dropna(how="all").reset_index(drop=True)
            return out, list(out.columns), before - len(out)
        if mode == "any_null_rows":
            cols = parameters.get("columns") or list(out.columns)
            _require_columns(out, cols)
            before = len(out)
            out = out.dropna(subset=cols).reset_index(drop=True)
            return out, cols, before - len(out)
        col = parameters.get("column")
        operator = parameters.get("operator", "is_null")
        value = parameters.get("value")
        drop_mask = _build_condition_mask(out, col, operator, value)
        before = len(out)
        out = out.loc[~drop_mask].reset_index(drop=True)
        return out, [col], before - len(out)

    if operation_name == "standardize_text":
        cols = _require_columns(out, parameters.get("columns") or [])
        case = parameters.get("case", "lower")
        trim_ws = bool(parameters.get("trim_whitespace", True))
        collapse_spaces = bool(parameters.get("collapse_spaces", True))
        changed_total = 0

        for col in cols:
            orig = out[col].copy()
            non_null = out[col].notna()
            s = out.loc[non_null, col].astype(str)
            if trim_ws:
                s = s.str.strip()
            if collapse_spaces:
                s = s.str.replace(r"\s+", " ", regex=True)
            if case == "lower":
                s = s.str.lower()
            elif case == "upper":
                s = s.str.upper()
            elif case == "title":
                s = s.str.title()
            elif case != "none":
                raise CleaningConfigError(f"Unsupported text case: {case}")
            out.loc[non_null, col] = s
            changed_total = max(
                changed_total,
                int((orig.fillna("") != out[col].fillna("")).sum()),
            )
        return out, cols, changed_total

    if operation_name == "numeric_transform":
        col = parameters.get("column")
        method = parameters.get("method", "round")
        _require_columns(out, [col])
        num = pd.to_numeric(out[col], errors="coerce")
        if num.isna().all():
            raise CleaningConfigError(f"Column '{col}' has no valid numeric values.")

        if method == "round":
            decimals = int(parameters.get("decimals", 2))
            out[col] = num.round(decimals)
        elif method == "abs":
            out[col] = num.abs()
        elif method == "log1p":
            if (num.dropna() < 0).any():
                raise CleaningConfigError("log1p requires non-negative values.")
            out[col] = np.log1p(num)
        elif method == "sqrt":
            if (num.dropna() < 0).any():
                raise CleaningConfigError("sqrt requires non-negative values.")
            out[col] = np.sqrt(num)
        elif method == "min_max_scale":
            mn, mx = num.min(), num.max()
            out[col] = 0.0 if mx == mn else (num - mn) / (mx - mn)
        elif method == "z_score":
            std = num.std()
            out[col] = 0.0 if std == 0 or pd.isna(std) else (num - num.mean()) / std
        else:
            raise CleaningConfigError(f"Unsupported numeric transform: {method}")
        return out, [col], int(num.notna().sum())

    if operation_name == "sort_records":
        cols = _require_columns(out, parameters.get("columns") or [])
        ascending = bool(parameters.get("ascending", True))
        out = out.sort_values(
            by=cols, ascending=ascending, na_position="last"
        ).reset_index(drop=True)
        return out, cols, len(out)

    if operation_name in {"cap_outliers", "remove_outliers"}:
        col = parameters.get("column")
        method = str(parameters.get("method", "iqr")).lower()
        _require_columns(out, [col])
        num = pd.to_numeric(out[col], errors="coerce")
        clean = num.dropna()
        if len(clean) < 4:
            return out, [col], 0

        if method == "iqr":
            factor = float(parameters.get("threshold", 1.5))
            q1, q3 = float(clean.quantile(0.25)), float(clean.quantile(0.75))
            iqr = q3 - q1
            if iqr == 0:
                return out, [col], 0
            lower, upper = q1 - factor * iqr, q3 + factor * iqr
        elif method == "zscore":
            threshold = float(parameters.get("threshold", 3.0))
            std = float(clean.std(ddof=1))
            if std == 0 or np.isnan(std):
                return out, [col], 0
            mean = float(clean.mean())
            lower, upper = mean - threshold * std, mean + threshold * std
        else:
            raise CleaningConfigError(f"Unsupported outlier method: {method}")

        outlier_mask = (num < lower) | (num > upper)
        affected = int(outlier_mask.sum())
        if operation_name == "cap_outliers":
            out[col] = num.clip(lower=lower, upper=upper)
        else:
            out = out.loc[~outlier_mask].reset_index(drop=True)
        return out, [col], affected

    if operation_name == "derive_column":
        target_name = str(parameters.get("new_column") or "").strip()
        expression = str(parameters.get("expression") or "")
        if not target_name:
            raise CleaningConfigError("new_column name is required for derive_column.")
        derived = _safe_eval_formula(out, expression)
        out[target_name] = derived
        return out, [target_name], int(derived.notna().sum())

    if operation_name == "split_column":
        col = parameters.get("column")
        delimiter = str(parameters.get("delimiter", ","))
        into = parameters.get("into") or []
        _require_columns(out, [col])
        if len(into) < 2:
            raise CleaningConfigError("Provide at least 2 target column names in 'into'.")
        parts = out[col].astype(str).str.split(delimiter, n=len(into) - 1, expand=True)
        for idx, new_col in enumerate(into):
            out[new_col] = parts[idx].str.strip() if idx in parts.columns else pd.NA
        return out, [col, *into], len(out)

    if operation_name == "merge_columns":
        cols = _require_columns(out, parameters.get("columns") or [])
        target_name = str(parameters.get("new_column") or "").strip()
        separator = str(parameters.get("separator", " "))
        if not target_name:
            raise CleaningConfigError("new_column name is required for merge_columns.")
        out[target_name] = out[cols].fillna("").astype(str).agg(separator.join, axis=1).str.strip()
        return out, [target_name], len(out)

    if operation_name == "encode_categorical":
        col = parameters.get("column")
        method = str(parameters.get("method", "onehot")).lower()
        _require_columns(out, [col])
        if method == "label":
            cat = out[col].astype("category")
            out[f"{col}_encoded"] = cat.cat.codes
            return out, [f"{col}_encoded"], len(out)
        if method == "onehot":
            dummies = pd.get_dummies(out[col], prefix=str(col), dummy_na=False, dtype=int)
            out = pd.concat([out, dummies], axis=1)
            return out, [str(c) for c in dummies.columns], len(out)
        raise CleaningConfigError(f"Unsupported encoding method: {method}")

    raise CleaningConfigError(f"Unknown cleaning operation: {operation_name}")


def _df_sample_records(df: pd.DataFrame, limit: int = 8) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for rec in df.head(limit).to_dict(orient="records"):
        records.append({str(k): _to_json_scalar(v) for k, v in rec.items()})
    return records


def preview_cleaning_operation(
    file_path: Path,
    file_format: str,
    operation_name: str,
    parameters: dict[str, Any],
) -> dict[str, Any]:
    df = _read_dataframe(file_path, file_format)
    transformed, affected_cols, affected_rows = execute_cleaning_operation(
        df, operation_name, parameters
    )
    return {
        "operation_name": operation_name,
        "affected_columns": affected_cols,
        "affected_rows": affected_rows,
        "rows_before": int(len(df)),
        "rows_after": int(len(transformed)),
        "columns_before": int(len(df.columns)),
        "columns_after": int(len(transformed.columns)),
        "before_columns": [str(c) for c in df.columns],
        "after_columns": [str(c) for c in transformed.columns],
        "before_sample": _df_sample_records(df, 8),
        "after_sample": _df_sample_records(transformed, 8),
    }


def analyze_missing_patterns(df: pd.DataFrame) -> dict[str, Any]:
    """Summarize missing-value counts, percentages, and top co-missing row patterns."""
    row_count = max(1, len(df))
    per_column = [
        {
            "column": str(c),
            "missing_count": int(df[c].isna().sum()),
            "missing_pct": round((int(df[c].isna().sum()) / row_count) * 100, 2),
        }
        for c in df.columns
    ]
    null_matrix = df.isna()
    rows_with_any_null = int(null_matrix.any(axis=1).sum())
    rows_all_null = int(null_matrix.all(axis=1).sum())
    pattern_keys = null_matrix.apply(
        lambda r: ",".join(str(c) for c, is_na in zip(df.columns, r) if is_na) or "__complete__",
        axis=1,
    )
    top_patterns = [
        {"missing_columns": [] if k == "__complete__" else k.split(","), "row_count": int(v)}
        for k, v in pattern_keys.value_counts().head(8).items()
    ]
    return {
        "row_count": int(len(df)),
        "rows_with_missing": rows_with_any_null,
        "rows_all_missing": rows_all_null,
        "per_column": per_column,
        "top_patterns": top_patterns,
    }


def execute_cleaning_recipe(
    df: pd.DataFrame,
    steps: list[dict[str, Any]],
) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    """Apply a reusable sequence of cleaning operations atomically (rolls back on failure)."""
    working = df.copy()
    history: list[dict[str, Any]] = []
    for idx, step in enumerate(steps):
        op_name = str(step.get("operation_name") or "")
        params = dict(step.get("parameters") or {})
        try:
            working, affected_cols, affected_rows = execute_cleaning_operation(
                working, op_name, params
            )
            history.append(
                {
                    "step": idx + 1,
                    "operation_name": op_name,
                    "affected_columns": affected_cols,
                    "affected_rows": affected_rows,
                    "rows_after": int(len(working)),
                    "columns_after": int(len(working.columns)),
                }
            )
        except Exception as exc:
            raise CleaningConfigError(
                f"Recipe failed at step {idx + 1} ('{op_name}'): {exc}"
            ) from exc
    return working, history


def write_dataframe_to_file(
    df: pd.DataFrame, target_path: Path, file_format: str
) -> int:
    fmt = file_format.lower().lstrip(".")
    if fmt == "csv":
        df.to_csv(target_path, index=False)
    elif fmt in {"xlsx", "xls"}:
        df.to_excel(target_path, index=False, engine="openpyxl")
    elif fmt == "json":
        df.to_json(target_path, orient="records", date_format="iso")
    elif fmt == "jsonl":
        df.to_json(target_path, orient="records", lines=True, date_format="iso")
    elif fmt == "parquet":
        df.to_parquet(target_path, index=False)
    else:
        raise CleaningConfigError(f"Unsupported output format: {file_format}")
    return int(target_path.stat().st_size)

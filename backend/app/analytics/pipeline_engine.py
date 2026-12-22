from collections import deque
from datetime import datetime, timezone
from pathlib import Path
import time
from typing import Any
import uuid

import pandas as pd

from app.analytics.cleaning_engine import (
    CleaningConfigError,
    execute_cleaning_operation,
    write_dataframe_to_file,
)
from app.analytics.dataset_profiler import _read_dataframe, profile_dataset
from app.models.dataset import Dataset, DatasetStatus
from app.utils.file_storage import get_storage_root

SUPPORTED_NODE_TYPES = {
    "dataset_input",
    "data_validation",
    "missing_values",
    "duplicate_removal",
    "column_transform",
    "row_filtering",
    "aggregation",
    "output_generation",
}


class PipelineValidationError(ValueError):
    """Raised when a pipeline DAG or node configuration is invalid."""


class PipelineNodeExecutionError(RuntimeError):
    """Raised when a specific node fails during pipeline execution."""

    def __init__(self, node_id: str, message: str) -> None:
        super().__init__(message)
        self.node_id = node_id


def _get_node_type(node: dict[str, Any]) -> str:
    data = node.get("data") or {}
    return str(data.get("nodeType") or node.get("type") or "")


def _get_node_config(node: dict[str, Any]) -> dict[str, Any]:
    data = node.get("data") or {}
    return dict(data.get("config") or {})


def validate_pipeline_graph(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
) -> list[str]:
    """
    Validate graph structure, node configs, connectivity, and DAG acyclicity.
    Returns an ordered topological execution plan (list of node IDs).
    """
    if not nodes:
        raise PipelineValidationError("Workflow must contain at least one node.")

    node_map: dict[str, dict[str, Any]] = {}
    for node in nodes:
        nid = str(node.get("id") or "")
        if not nid:
            raise PipelineValidationError("Every node must have a valid ID.")
        if nid in node_map:
            raise PipelineValidationError(f"Duplicate node ID '{nid}'.")
        ntype = _get_node_type(node)
        if ntype not in SUPPORTED_NODE_TYPES:
            raise PipelineValidationError(
                f"Unsupported node type '{ntype}' on node '{nid}'."
            )
        node_map[nid] = node

    input_nodes = [nid for nid, n in node_map.items() if _get_node_type(n) == "dataset_input"]
    output_nodes = [nid for nid, n in node_map.items() if _get_node_type(n) == "output_generation"]

    if not input_nodes:
        raise PipelineValidationError(
            "Workflow must include at least one Dataset Input node."
        )
    if not output_nodes:
        raise PipelineValidationError(
            "Workflow must include at least one Output Generation node."
        )

    # Validate node-level required configs
    for nid, node in node_map.items():
        ntype = _get_node_type(node)
        cfg = _get_node_config(node)
        if ntype == "dataset_input" and not cfg.get("dataset_id"):
            raise PipelineValidationError(
                f"Dataset Input node '{nid}' must select a dataset."
            )
        if ntype == "row_filtering" and not cfg.get("column"):
            raise PipelineValidationError(
                f"Row Filtering node '{nid}' must specify a column."
            )
        if ntype == "aggregation" and (not cfg.get("group_by") or not cfg.get("target_column")):
            raise PipelineValidationError(
                f"Aggregation node '{nid}' must specify group_by and target_column."
            )

    # Build adjacency & in-degree for topological sort (Kahn's algorithm)
    adj: dict[str, list[str]] = {nid: [] for nid in node_map}
    in_degree: dict[str, int] = {nid: 0 for nid in node_map}

    for edge in edges:
        src = str(edge.get("source") or "")
        tgt = str(edge.get("target") or "")
        if src not in node_map or tgt not in node_map:
            raise PipelineValidationError(
                f"Edge '{src} -> {tgt}' references a missing node."
            )
        if src == tgt:
            raise PipelineValidationError(
                f"Self-loop detected on node '{src}'."
            )
        adj[src].append(tgt)
        in_degree[tgt] += 1

    # Non-input nodes must have at least one incoming edge
    for nid, node in node_map.items():
        ntype = _get_node_type(node)
        if ntype == "dataset_input" and in_degree[nid] > 0:
            raise PipelineValidationError(
                f"Dataset Input node '{nid}' cannot have incoming connections."
            )
        if ntype != "dataset_input" and in_degree[nid] == 0:
            raise PipelineValidationError(
                f"Node '{nid}' ({ntype}) is disconnected and has no input."
            )

    queue: deque[str] = deque(
        [nid for nid, deg in in_degree.items() if deg == 0]
    )
    topo_order: list[str] = []

    while queue:
        curr = queue.popleft()
        topo_order.append(curr)
        for nxt in adj[curr]:
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                queue.append(nxt)

    if len(topo_order) != len(node_map):
        raise PipelineValidationError(
            "Circular dependency detected in workflow graph."
        )

    return topo_order


def execute_pipeline_plan(
    *,
    db,
    workspace_id: uuid.UUID,
    user_id: uuid.UUID | None,
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
    execution_plan: list[str],
) -> dict[str, Any]:
    """Execute a validated topological pipeline plan using real Pandas/NumPy operations."""
    node_map = {str(n["id"]): n for n in nodes}
    parents: dict[str, list[str]] = {str(n["id"]): [] for n in nodes}
    for e in edges:
        parents[str(e["target"])].append(str(e["source"]))

    dataframes: dict[str, pd.DataFrame] = {}
    node_statuses: dict[str, dict[str, Any]] = {}
    logs: list[dict[str, Any]] = []
    output_dataset_ids: list[str] = []

    def log(level: str, node_id: str | None, message: str) -> None:
        logs.append(
            {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "level": level,
                "node_id": node_id,
                "message": message,
            }
        )

    log("INFO", None, f"Starting pipeline execution ({len(execution_plan)} nodes).")

    for nid in execution_plan:
        node = node_map[nid]
        ntype = _get_node_type(node)
        cfg = _get_node_config(node)
        label = str((node.get("data") or {}).get("label") or ntype)
        t0 = time.perf_counter()

        try:
            if ntype == "dataset_input":
                ds_id = uuid.UUID(str(cfg["dataset_id"]))
                ds = db.get(Dataset, ds_id)
                if not ds or ds.workspace_id != workspace_id:
                    raise PipelineNodeExecutionError(
                        nid, f"Input dataset '{ds_id}' not found in workspace."
                    )
                df = _read_dataframe(Path(ds.storage_path), ds.file_format)
                dataframes[nid] = df
                rows_in, rows_out = len(df), len(df)
                log("INFO", nid, f"Loaded '{ds.name}' ({rows_out} rows).")

            else:
                parent_ids = parents.get(nid, [])
                if not parent_ids or parent_ids[0] not in dataframes:
                    raise PipelineNodeExecutionError(
                        nid, f"Missing upstream data for node '{label}'."
                    )
                df = dataframes[parent_ids[0]].copy()
                rows_in = len(df)

                if ntype == "data_validation":
                    req_cols = [c for c in (cfg.get("required_columns") or []) if c]
                    missing_cols = [c for c in req_cols if c not in df.columns]
                    if missing_cols:
                        raise PipelineNodeExecutionError(
                            nid,
                            f"Validation failed: missing required columns {', '.join(missing_cols)}.",
                        )
                    if not cfg.get("allow_nulls", True) and req_cols:
                        null_cnt = int(df[req_cols].isna().sum().sum())
                        if null_cnt > 0 and cfg.get("fail_on_error", True):
                            raise PipelineNodeExecutionError(
                                nid,
                                f"Validation failed: {null_cnt} null values found in required columns.",
                            )
                    rows_out = len(df)
                    dataframes[nid] = df
                    log("INFO", nid, f"Validated {len(req_cols)} required columns.")

                elif ntype == "missing_values":
                    col = cfg.get("column")
                    strategy = cfg.get("strategy", "median")
                    if strategy == "drop_rows":
                        out_df, _, _ = execute_cleaning_operation(
                            df,
                            "remove_unwanted_records",
                            {"mode": "any_null_rows", "columns": [col] if col else list(df.columns)},
                        )
                    else:
                        is_num = col in df.columns and pd.api.types.is_numeric_dtype(df[col])
                        op_name = "fill_missing_numeric" if is_num else "fill_missing_categorical"
                        out_df, _, _ = execute_cleaning_operation(
                            df,
                            op_name,
                            {
                                "column": col,
                                "strategy": strategy,
                                "fill_value": cfg.get("fill_value"),
                            },
                        )
                    rows_out = len(out_df)
                    dataframes[nid] = out_df
                    log("INFO", nid, f"Handled missing values on '{col}' ({strategy}).")

                elif ntype == "duplicate_removal":
                    out_df, _, removed = execute_cleaning_operation(
                        df,
                        "remove_duplicates",
                        {
                            "subset": cfg.get("subset") or None,
                            "keep": cfg.get("keep", "first"),
                        },
                    )
                    rows_out = len(out_df)
                    dataframes[nid] = out_df
                    log("INFO", nid, f"Removed {removed} duplicate rows.")

                elif ntype == "column_transform":
                    action = cfg.get("action", "rename")
                    col = cfg.get("column")
                    if action == "rename":
                        out_df, _, _ = execute_cleaning_operation(
                            df, "rename_columns", {"mapping": {col: cfg.get("new_name", col)}}
                        )
                    elif action == "convert_dtype":
                        out_df, _, _ = execute_cleaning_operation(
                            df,
                            "convert_dtype",
                            {"column": col, "target_type": cfg.get("target_type", "string")},
                        )
                    elif action == "standardize_text":
                        out_df, _, _ = execute_cleaning_operation(
                            df,
                            "standardize_text",
                            {"columns": [col], "case": cfg.get("case", "lower")},
                        )
                    elif action == "delete":
                        out_df, _, _ = execute_cleaning_operation(
                            df, "delete_columns", {"columns": [col]}
                        )
                    else:
                        raise PipelineNodeExecutionError(nid, f"Unknown transform action '{action}'.")
                    rows_out = len(out_df)
                    dataframes[nid] = out_df
                    log("INFO", nid, f"Applied column transform '{action}' on '{col}'.")

                elif ntype == "row_filtering":
                    out_df, _, dropped = execute_cleaning_operation(
                        df,
                        "filter_rows",
                        {
                            "column": cfg.get("column"),
                            "operator": cfg.get("operator", "not_null"),
                            "value": cfg.get("value"),
                        },
                    )
                    rows_out = len(out_df)
                    dataframes[nid] = out_df
                    log("INFO", nid, f"Filtered rows ({dropped} dropped, {rows_out} kept).")

                elif ntype == "aggregation":
                    group_cols = [c for c in (cfg.get("group_by") or []) if c in df.columns]
                    target_col = str(cfg.get("target_column") or "")
                    agg_func = str(cfg.get("agg_func") or "count")
                    if not group_cols or target_col not in df.columns:
                        raise PipelineNodeExecutionError(
                            nid, "Aggregation group_by or target_column not found in DataFrame."
                        )
                    if agg_func not in {"count", "sum", "mean", "min", "max"}:
                        raise PipelineNodeExecutionError(
                            nid, f"Unsupported aggregation '{agg_func}'."
                        )
                    out_df = (
                        df.groupby(group_cols, dropna=False)[target_col]
                        .agg(agg_func)
                        .reset_index()
                        .rename(columns={target_col: f"{target_col}_{agg_func}"})
                    )
                    rows_out = len(out_df)
                    dataframes[nid] = out_df
                    log("INFO", nid, f"Aggregated {rows_in} -> {rows_out} rows ({agg_func}).")

                elif ntype == "output_generation":
                    out_name = str(cfg.get("output_name") or f"Pipeline Output {datetime.now(timezone.utc).strftime('%H%M%S')}")
                    out_fmt = "xlsx" if cfg.get("output_format") == "xlsx" else "csv"
                    new_ds_id = uuid.uuid4()
                    target_dir = get_storage_root() / str(workspace_id) / str(new_ds_id)
                    target_dir.mkdir(parents=True, exist_ok=True)
                    target_path = (target_dir / f"v1_{uuid.uuid4().hex[:8]}.{out_fmt}").resolve()

                    file_size = write_dataframe_to_file(df, target_path, out_fmt)
                    prof = profile_dataset(target_path, out_fmt)

                    new_ds = Dataset(
                        id=new_ds_id,
                        workspace_id=workspace_id,
                        uploaded_by_id=user_id,
                        name=out_name[:200],
                        original_filename=f"{out_name.lower().replace(' ', '_')}.{out_fmt}",
                        storage_path=str(target_path),
                        file_format=out_fmt,
                        file_size_bytes=file_size,
                        row_count=prof["row_count"],
                        column_count=prof["column_count"],
                        status=DatasetStatus.READY,
                        schema_json=prof["schema_json"],
                        profiling_summary=prof["profiling_summary"],
                        current_version=1,
                    )
                    db.add(new_ds)
                    db.flush()
                    output_dataset_ids.append(str(new_ds_id))
                    rows_out = len(df)
                    dataframes[nid] = df
                    log("INFO", nid, f"Generated output dataset '{out_name}' ({rows_out} rows).")
                else:
                    raise PipelineNodeExecutionError(nid, f"Unsupported node '{ntype}'.")

            duration_ms = int((time.perf_counter() - t0) * 1000)
            node_statuses[nid] = {
                "status": "completed",
                "label": label,
                "node_type": ntype,
                "rows_in": rows_in,
                "rows_out": rows_out,
                "duration_ms": duration_ms,
                "error": None,
            }

        except (PipelineNodeExecutionError, CleaningConfigError, Exception) as exc:
            duration_ms = int((time.perf_counter() - t0) * 1000)
            err_msg = str(exc)
            node_statuses[nid] = {
                "status": "failed",
                "label": label,
                "node_type": ntype,
                "rows_in": 0,
                "rows_out": 0,
                "duration_ms": duration_ms,
                "error": err_msg,
            }
            log("ERROR", nid, f"Node '{label}' failed: {err_msg}")
            return {
                "status": "failed",
                "node_statuses": node_statuses,
                "logs": logs,
                "output_dataset_ids": output_dataset_ids,
                "failed_node_id": nid,
                "error_message": err_msg,
            }

    log("INFO", None, "Pipeline execution completed successfully.")
    return {
        "status": "completed",
        "node_statuses": node_statuses,
        "logs": logs,
        "output_dataset_ids": output_dataset_ids,
        "failed_node_id": None,
        "error_message": None,
    }

# NEXORA — Complete Backend Upgrade Audit (Phase 0)

Generated after inspecting the existing backend source code under `backend/app/` and running the baseline test suite (`python -m pytest -q`: **24 passed, 4 failed**).

## 1. Module Classification Matrix

| Module / Service | Source File(s) | Current Classification | Key Gaps & Upgrade Opportunities |
|---|---|---|---|
| **File Storage & Ingestion** | `app/utils/file_storage.py` | **Partially implemented** | Supports CSV/XLSX/XLS with magic-byte checks and `StorageBackend` protocol. Missing **JSON/JSONL** and **Parquet** ingestion/export validation and magic checks. |
| **Dataset Profiler** | `app/analytics/dataset_profiler.py` | **Partially implemented** | Real Pandas profiling + paginated CSV preview. Missing **JSON/Parquet** readers, **datetime string inference**, chunked profiling helper for large CSVs, and skewness/cardinality metadata. |
| **Cleaning Studio Engine** | `app/analytics/cleaning_engine.py` | **Partially implemented** | Implements 12 real Pandas/NumPy operations. Missing **`ffill`/`bfill`**, **outlier detection/capping/removal** (IQR & Z-score), **column split/merge**, **categorical encoding**, **safe AST derived formula evaluation**, **missing-value pattern analysis**, and **reusable cleaning recipes** with validation & rollback. |
| **Data Quality Engine** | `app/analytics/quality_engine.py` | **Partially implemented** | Evaluates 5 dimensions (completeness, uniqueness, validity, consistency, type correctness) + email regex + IQR outliers. Missing **Timeliness**, **custom restricted validation rule engine** (`not_null`, `unique`, `dtype`, `numeric_range`, `string_length`, `regex`, `allowed_values`, `date_range`, `cross_column`), failing row samples, and explicit scoring-weight explanation. |
| **Automated EDA Engine** | `app/analytics/eda_engine.py` | **Partially implemented** | Computes mean/median/mode/min/max/variance/std/Q1/Q3/IQR, histograms, box plots, categorical frequencies, and Pearson/Spearman matrices. Missing **skewness**, **kurtosis**, **percentiles (p5/p95)**, **cardinality ratio**, **multicollinearity detection**, **class imbalance analysis**, and **evidence-based automated insights**. |
| **Visualization Engine** | `app/analytics/visualization_engine.py` | **Partially implemented** | Supports `bar`, `line`, `area`, `pie`, `scatter`, `histogram`, `heatmap` with filters and sampling. Missing **`donut`**, **`box` / `boxplot`**, **`stacked_bar`**, explicit sort order, and sampling transparency metadata (`sampled`, `total_rows`). |
| **Pipeline Engine** | `app/analytics/pipeline_engine.py` | **Fully implemented (core)** | Kahn topological DAG validation, 8 real node types, logs, durations, output dataset creation. Note: baseline `test_pipeline_execution_all_8_nodes_and_failure_retry` failed because Celery worker wasn't executing queued tasks in test mode. |
| **Machine Learning Engine** | `app/ml/ml_engine.py` | **Partially implemented** | Leak-free `train_test_split` + `ColumnTransformer` + HMAC-signed `joblib` artifacts for 3 regression + 3 classification models. Missing **Clustering (`kmeans` with inertia & silhouette)**, **feature importance extraction**, and **Ridge/GradientBoosting** options. |
| **Reporting Engine** | `app/services/report_service.py` | **Fully implemented (core)** | Real PDF (ReportLab + vector chart), multi-sheet Excel, and CSV reports. Can enrich with new EDA insights and quality rule summaries when present. |
| **Smart Search & Recommendations** | `app/services/search_service.py` | **Fully implemented (core)** | Workspace-isolated search across modules, academy, docs, workspaces, datasets (+ columns), pipelines, reports, ML models, notifications with synonym expansion, intent detection, fuzzy typo tolerance, and recommendations. |
| **Background Tasks (Celery/Redis)** | `app/tasks/celery_app.py` | **Partially implemented** | Configured with JSON serialization & UTC; missing explicit task soft/hard timeouts, safe fallback / eager test guidance, and standardized retry/backoff defaults. |
| **Security & Multi-Tenant Isolation** | `app/main.py`, `app/api/deps.py`, `app/ml/ml_engine.py` | **Fully implemented (core)** | JWT auth, RBAC workspace membership checks, security headers, path traversal checks, HMAC-signed ML artifacts, magic-byte upload checks. Need safe AST formula evaluation for derived columns (zero raw `eval()`). |

## 2. Baseline Test Results (`python -m pytest -q`)

- **Passed:** 24
- **Failed:** 4
  - `tests/test_bi_reports.py::test_bi_dashboard_metrics_and_report_exports` (`total_datasets == 1` vs expected `2` because pipeline execution was queued to Celery instead of completing synchronously with no worker running)
  - `tests/test_ml.py::test_all_regression_algorithms_and_prediction` (queued Celery task)
  - `tests/test_ml.py::test_all_classification_algorithms_and_artifact_integrity` (queued Celery task)
  - `tests/test_pipelines.py::test_pipeline_execution_all_8_nodes_and_failure_retry` (queued Celery task)
- **Warnings:** `DatasetDetailResponse.schema_json` and `DatasetPreviewResponse.schema_json` shadow attribute warning in Pydantic (non-blocking).

## 3. Prioritized Upgrade Plan (Phases 1–13)

1. **Phase 1 — Core Data Engineering Foundation:** Add JSON/JSONL & Parquet ingestion/export validation in `file_storage.py` and `dataset_profiler.py`; add smart datetime inference for string date columns and chunk-based CSV profiling helper.
2. **Phase 2 — Cleaning Studio Upgrade:** Add `ffill`/`bfill`, outlier management (`cap_outliers`, `remove_outliers` with IQR/Z-score), `split_column`, `merge_columns`, `encode_categorical`, `derive_column` (AST-safe math evaluator), `analyze_missing_patterns`, and `execute_cleaning_recipe`.
3. **Phase 3 — Data Quality Engine Upgrade:** Add `timeliness_score`, `evaluate_validation_rules` (9 rule types with failing row indices), explicit `scoring_explanation` & weights metadata, and quality delta comparison helper.
4. **Phase 4 — Automated EDA Engine Upgrade:** Add skewness, kurtosis, percentiles (`p5`, `p95`), cardinality ratio, missing %, multicollinearity pairs (`|r| >= 0.85`), class imbalance summary, and evidence-based automated `insights`.
5. **Phase 5 — Visualization Backend Upgrade:** Add `donut`, `boxplot`, `stacked_bar`, sort direction, and explicit `sampled` / `total_rows` metadata.
6. **Phase 6 & 7 — Pipeline & ML Engine Upgrade:** Add `kmeans` clustering (inertia, silhouette score, cluster summaries) and feature importance extraction in `ml_engine.py`, plus Celery timeout/retry safety defaults in `celery_app.py`.
7. **Phase 13 — Comprehensive Unit & Integration Verification:** Add targeted unit tests covering every new capability (valid, empty, missing, duplicate, outlier, AST safety, quality rules, EDA insights, visualization types, clustering, feature importance, cleaning recipe end-to-end) and verify zero regressions.

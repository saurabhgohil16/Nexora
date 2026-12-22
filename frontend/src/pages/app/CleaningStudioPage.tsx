import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import {
  Eye,
  History,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import { cleaningService } from "@/services/cleaningService";
import { datasetService } from "@/services/datasetService";
import type {
  CleaningOperationType,
  CleaningPreviewResponse,
} from "@/types/cleaning";
import { formatDate } from "@/utils/format";

const OPERATIONS: { value: CleaningOperationType; label: string }[] = [
  { value: "detect_missing", label: "1. Detect Missing Values" },
  { value: "fill_missing_numeric", label: "2. Fill Missing Numeric" },
  { value: "fill_missing_categorical", label: "3. Fill Missing Categorical" },
  { value: "remove_duplicates", label: "4. Remove Duplicates" },
  { value: "rename_columns", label: "5. Rename Column" },
  { value: "delete_columns", label: "6. Delete Columns" },
  { value: "convert_dtype", label: "7. Convert Data Type" },
  { value: "filter_rows", label: "8. Filter Rows (Keep)" },
  { value: "remove_unwanted_records", label: "9. Remove Unwanted Records" },
  { value: "standardize_text", label: "10. Standardize Text Values" },
  { value: "numeric_transform", label: "11. Numerical Transformation" },
  { value: "sort_records", label: "12. Sort Records" },
];

export function CleaningStudioPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [operation, setOperation] =
    useState<CleaningOperationType>("detect_missing");

  // Dynamic parameters
  const [strategy, setStrategy] = useState("median");
  const [fillValue, setFillValue] = useState("");
  const [keepDup, setKeepDup] = useState("first");
  const [renameTo, setRenameTo] = useState("");
  const [targetType, setTargetType] = useState("float");
  const [filterOp, setFilterOp] = useState("not_null");
  const [filterVal, setFilterVal] = useState("");
  const [textCase, setTextCase] = useState("lower");
  const [numMethod, setNumMethod] = useState("round");
  const [sortAsc, setSortAsc] = useState(true);

  const [previewData, setPreviewData] =
    useState<CleaningPreviewResponse | null>(null);
  const [opError, setOpError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: datasetList } = useQuery({
    queryKey: ["datasets-ready", activeWorkspace?.id],
    queryFn: () =>
      datasetService.list(activeWorkspace!.id, {
        status: "ready",
        page_size: 100,
      }),
    enabled: Boolean(activeWorkspace?.id),
  });

  const readyDatasets = datasetList?.items || [];

  useEffect(() => {
    if (!selectedDatasetId && readyDatasets.length > 0) {
      setSelectedDatasetId(readyDatasets[0].id);
    }
  }, [readyDatasets, selectedDatasetId]);

  const { data: detail } = useQuery({
    queryKey: ["dataset-detail", activeWorkspace?.id, selectedDatasetId],
    queryFn: () =>
      datasetService.detail(activeWorkspace!.id, selectedDatasetId),
    enabled: Boolean(activeWorkspace?.id && selectedDatasetId),
  });

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: [
      "dataset-preview",
      activeWorkspace?.id,
      selectedDatasetId,
      detail?.current_version,
    ],
    queryFn: () =>
      datasetService.preview(activeWorkspace!.id, selectedDatasetId, 1, 15),
    enabled: Boolean(
      activeWorkspace?.id && selectedDatasetId && detail?.status === "ready"
    ),
  });

  const { data: history = [] } = useQuery({
    queryKey: ["cleaning-history", activeWorkspace?.id, selectedDatasetId],
    queryFn: () =>
      cleaningService.history(activeWorkspace!.id, selectedDatasetId),
    enabled: Boolean(activeWorkspace?.id && selectedDatasetId),
  });

  const columns = (detail?.schema_json || []).map((c) => c.name);
  const validSelectedColumns = selectedColumns.filter((c) =>
    columns.includes(c)
  );
  const primaryCol = validSelectedColumns[0] || columns[0] || "";

  // Drop any stale/ghost column names whenever the dataset schema changes (rename, delete, restore).
  useEffect(() => {
    setSelectedColumns((prev) => {
      const filtered = prev.filter((c) => columns.includes(c));
      return filtered.length === prev.length ? prev : filtered;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.current_version, detail?.id]);

  const toggleColumn = (col: string) => {
    setSelectedColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const buildParameters = (): Record<string, unknown> => {
    switch (operation) {
      case "detect_missing":
        return {
          columns: validSelectedColumns.length ? validSelectedColumns : columns,
        };
      case "fill_missing_numeric":
      case "fill_missing_categorical":
        return { column: primaryCol, strategy, fill_value: fillValue };
      case "remove_duplicates":
        return {
          subset: validSelectedColumns.length ? validSelectedColumns : undefined,
          keep: keepDup,
        };
      case "rename_columns":
        return { mapping: primaryCol && renameTo ? { [primaryCol]: renameTo } : {} };
      case "delete_columns":
        return { columns: validSelectedColumns };
      case "convert_dtype":
        return { column: primaryCol, target_type: targetType };
      case "filter_rows":
      case "remove_unwanted_records":
        return { column: primaryCol, operator: filterOp, value: filterVal };
      case "standardize_text":
        return {
          columns: validSelectedColumns.length ? validSelectedColumns : [primaryCol],
          case: textCase,
          trim_whitespace: true,
          collapse_spaces: true,
        };
      case "numeric_transform":
        return { column: primaryCol, method: numMethod, decimals: 2 };
      case "sort_records":
        return {
          columns: validSelectedColumns.length ? validSelectedColumns : [primaryCol],
          ascending: sortAsc,
        };
      default:
        return {};
    }
  };

  const handlePreview = async () => {
    if (!activeWorkspace || !selectedDatasetId) return;
    setOpError(null);
    setBusy(true);
    try {
      const res = await cleaningService.preview(
        activeWorkspace.id,
        selectedDatasetId,
        operation,
        buildParameters()
      );
      setPreviewData(res);
    } catch (err: unknown) {
      const detailMsg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Preview failed";
      setOpError(detailMsg);
    } finally {
      setBusy(false);
    }
  };

  const refreshAll = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["dataset-detail", activeWorkspace?.id, selectedDatasetId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["dataset-preview", activeWorkspace?.id, selectedDatasetId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["cleaning-history", activeWorkspace?.id, selectedDatasetId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["quality-report", activeWorkspace?.id, selectedDatasetId],
    });
  };

  const handleApply = async () => {
    if (!activeWorkspace || !selectedDatasetId) return;
    setOpError(null);
    setBusy(true);
    try {
      await cleaningService.apply(
        activeWorkspace.id,
        selectedDatasetId,
        operation,
        buildParameters()
      );
      setPreviewData(null);
      setSelectedColumns([]);
      setRenameTo("");
      setOpError(null);
      await refreshAll();
    } catch (err: unknown) {
      const detailMsg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Apply failed";
      setOpError(detailMsg);
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (versionNumber: number) => {
    if (!activeWorkspace || !selectedDatasetId) return;
    setBusy(true);
    try {
      await cleaningService.restoreVersion(
        activeWorkspace.id,
        selectedDatasetId,
        versionNumber
      );
      setSelectedColumns([]);
      setPreviewData(null);
      setOpError(null);
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Dataset Selector */}
      <div data-tour="cleaning-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Data Cleaning Studio
            </h1>
            <ContextualHelp
              title="Data Cleaning Studio"
              purpose="Apply 12 deterministic Pandas/NumPy operations—imputation, deduplication, renaming, type conversion, filtering, and scaling—while preserving your original dataset."
              whenToUse="Use before EDA or ML training whenever quality checks reveal missing values, duplicates, or inconsistent text."
              example="Select 'Fill missing numerical values' with strategy 'median', click Preview Changes, and apply to create Dataset v2."
              academySlug="data-cleaning-guide"
            />
          </div>
          <p className="text-sm text-slate-400">
            Preview transformations, generate immutable versions, and restore
            any prior state.
          </p>
        </div>

        <GlassSelect
          ariaLabel="Select dataset"
          value={selectedDatasetId}
          onChange={(val) => {
            setSelectedDatasetId(val);
            setSelectedColumns([]);
            setPreviewData(null);
          }}
          placeholder="No ready datasets"
          options={readyDatasets.map((ds) => ({
            value: ds.id,
            label: `${ds.name} (v${ds.current_version})`,
          }))}
          className="min-w-[240px] sm:w-auto"
          triggerClassName="rounded-full px-4 font-medium"
        />
      </div>

      {opError && (
        <div className="rounded-xl border border-[#991b1b]/25 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200">
          {opError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Operations & Column Selector */}
        <Card className="space-y-5 p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Cleaning Operation
            </h2>
          </div>

          <div>
            <label
              htmlFor="cleaning-operation-select"
              className="block text-xs font-semibold text-slate-200"
            >
              Select Operation
            </label>
            <GlassSelect
              id="cleaning-operation-select"
              value={operation}
              onChange={(val) => {
                setOperation(val as CleaningOperationType);
                setPreviewData(null);
              }}
              options={OPERATIONS}
              className="mt-1.5"
            />
          </div>

          {/* Column Selector */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-200">
                Columns ({validSelectedColumns.length || "auto"})
              </label>
              {columns.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allSelected =
                      validSelectedColumns.length === columns.length;
                    setSelectedColumns(allSelected ? [] : [...columns]);
                  }}
                  className="text-xs font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
                >
                  {validSelectedColumns.length === columns.length
                    ? "Clear All"
                    : "Select All"}
                </button>
              )}
            </div>
            <div className="mt-1.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-[10px] border border-white/10 bg-white/[0.055] p-2.5">
              {columns.map((col) => {
                const active = selectedColumns.includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => toggleColumn(col)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#10B981] text-[#032218] font-semibold"
                        : "border border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/[0.06]"
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Parameters */}
          {(operation === "fill_missing_numeric" ||
            operation === "fill_missing_categorical") && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Strategy
                </label>
                <GlassSelect
                  ariaLabel="Missing value strategy"
                  value={strategy}
                  onChange={setStrategy}
                  className="mt-1"
                  triggerClassName="h-9"
                  options={[
                    ...(operation === "fill_missing_numeric"
                      ? [
                          { value: "median", label: "Median" },
                          { value: "mean", label: "Mean" },
                          { value: "zero", label: "Zero (0)" },
                        ]
                      : []),
                    { value: "mode", label: "Mode (Most Frequent)" },
                    { value: "constant", label: "Constant Value" },
                  ]}
                />
              </div>
              {strategy === "constant" && (
                <input
                  type="text"
                  value={fillValue}
                  onChange={(e) => setFillValue(e.target.value)}
                  placeholder="Enter replacement value..."
                  className="h-9 w-full rounded-[10px] border border-white/15 px-3 text-sm"
                />
              )}
            </div>
          )}

          {operation === "remove_duplicates" && (
            <div>
              <label className="block text-xs font-semibold text-slate-200">
                Keep Policy
              </label>
              <GlassSelect
                ariaLabel="Keep policy"
                value={keepDup}
                onChange={setKeepDup}
                className="mt-1"
                triggerClassName="h-9"
                options={[
                  { value: "first", label: "Keep First" },
                  { value: "last", label: "Keep Last" },
                  { value: "none", label: "Drop All Duplicates" },
                ]}
              />
            </div>
          )}

          {operation === "rename_columns" && (
            <input
              type="text"
              value={renameTo}
              onChange={(e) => setRenameTo(e.target.value)}
              placeholder={`New name for "${primaryCol}"`}
              className="h-9 w-full rounded-[10px] border border-white/15 px-3 text-sm"
            />
          )}

          {operation === "convert_dtype" && (
            <GlassSelect
              ariaLabel="Target data type"
              value={targetType}
              onChange={setTargetType}
              triggerClassName="h-9"
              options={[
                { value: "int", label: "Integer" },
                { value: "float", label: "Float" },
                { value: "string", label: "String" },
                { value: "boolean", label: "Boolean" },
                { value: "datetime", label: "Datetime" },
              ]}
            />
          )}

          {(operation === "filter_rows" ||
            operation === "remove_unwanted_records") && (
            <div className="space-y-2.5">
              <GlassSelect
                ariaLabel="Filter operator"
                value={filterOp}
                onChange={setFilterOp}
                triggerClassName="h-9"
                options={[
                  { value: "not_null", label: "Is Not Null" },
                  { value: "is_null", label: "Is Null" },
                  { value: "eq", label: "Equals" },
                  { value: "neq", label: "Not Equals" },
                  { value: "gt", label: "Greater Than" },
                  { value: "lt", label: "Less Than" },
                  { value: "contains", label: "Contains Text" },
                ]}
              />
              {!["not_null", "is_null"].includes(filterOp) && (
                <input
                  type="text"
                  value={filterVal}
                  onChange={(e) => setFilterVal(e.target.value)}
                  placeholder="Comparison value..."
                  className="h-9 w-full rounded-[10px] border border-white/15 px-3 text-sm"
                />
              )}
            </div>
          )}

          {operation === "standardize_text" && (
            <GlassSelect
              ariaLabel="Text case"
              value={textCase}
              onChange={setTextCase}
              triggerClassName="h-9"
              options={[
                { value: "lower", label: "lowercase" },
                { value: "upper", label: "UPPERCASE" },
                { value: "title", label: "Title Case" },
                { value: "none", label: "Trim Spaces Only" },
              ]}
            />
          )}

          {operation === "numeric_transform" && (
            <GlassSelect
              ariaLabel="Numerical transformation method"
              value={numMethod}
              onChange={setNumMethod}
              triggerClassName="h-9"
              options={[
                { value: "round", label: "Round (2 decimals)" },
                { value: "abs", label: "Absolute Value" },
                { value: "log1p", label: "Log(1 + x)" },
                { value: "sqrt", label: "Square Root" },
                { value: "min_max_scale", label: "Min-Max Scale [0, 1]" },
                { value: "z_score", label: "Z-Score Standardize" },
              ]}
            />
          )}

          {operation === "sort_records" && (
            <GlassSelect
              ariaLabel="Sort direction"
              value={sortAsc ? "asc" : "desc"}
              onChange={(val) => setSortAsc(val === "asc")}
              triggerClassName="h-9"
              options={[
                { value: "asc", label: "Ascending" },
                { value: "desc", label: "Descending" },
              ]}
            />
          )}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={!selectedDatasetId || busy}
              onClick={handlePreview}
            >
              {busy ? (
                <GlobalLoader mode="inline" size="sm" message="Previewing..." />
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  Preview
                </>
              )}
            </Button>
            {canEdit && (
              <Button
                type="button"
                variant="primary"
                className="flex-1"
                disabled={!selectedDatasetId || busy}
                onClick={handleApply}
              >
                {busy ? (
                  <GlobalLoader mode="inline" size="sm" tone="inverse" message="Applying..." />
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Apply
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>

        {/* Right: Current Spreadsheet Preview */}
        <Card className="overflow-hidden p-0 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Live Dataset Preview
              </h2>
              <p className="text-xs text-slate-400">
                {detail
                  ? `v${detail.current_version} • ${detail.row_count?.toLocaleString()} rows × ${detail.column_count} columns`
                  : "Select a dataset"}
              </p>
            </div>
            {detail && (
              <Badge variant="info">Version v{detail.current_version}</Badge>
            )}
          </div>

          <div className="max-h-[420px] overflow-auto">
            {previewLoading ? (
              <GlobalLoader mode="section" message="Loading dataset preview..." />
            ) : !preview ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Select a dataset to preview records.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-white/[0.055] border-b border-white/10">
                  <tr>
                    <th className="px-3 py-2.5 font-mono text-slate-400">#</th>
                    {preview.columns.map((col) => (
                      <th
                        key={col}
                        className="px-3 py-2.5 font-semibold text-white"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {preview.rows.map((row) => (
                    <tr key={row.row_number} className="hover:bg-white/[0.06]">
                      <td className="px-3 py-2 font-mono text-slate-400 tabular-nums">
                        {row.row_number}
                      </td>
                      {preview.columns.map((col) => {
                        const v = row.data[col];
                        return (
                          <td
                            key={col}
                            className="max-w-[200px] truncate px-3 py-2 font-mono text-white"
                          >
                            {v === null || v === undefined ? (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                NULL
                              </span>
                            ) : (
                              String(v)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>

      {/* Before / After Preview Panel */}
      {previewData && (
        <Card className="border-2 border-emerald-500/60 p-5 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-white">
                Before / After Preview — {previewData.operation_name}
              </h2>
              <p className="text-xs text-slate-400">
                Affected Columns: {previewData.affected_columns.join(", ")} •
                Affected Rows: {previewData.affected_rows} • Rows:{" "}
                {previewData.rows_before} → {previewData.rows_after}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setPreviewData(null)}
              >
                <X className="h-4 w-4" />
                Cancel
              </Button>
              {canEdit && (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={handleApply}
                >
                  Apply &amp; Create New Version
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(
              [
                {
                  title: "Before Sample",
                  cols: previewData.before_columns,
                  rows: previewData.before_sample,
                },
                {
                  title: "After Sample",
                  cols: previewData.after_columns,
                  rows: previewData.after_sample,
                },
              ] as const
            ).map((pane) => (
              <div
                key={pane.title}
                className="overflow-x-auto rounded-xl border border-white/10"
              >
                <div className="bg-white/[0.055] px-3.5 py-2 text-xs font-semibold text-white border-b border-white/10">
                  {pane.title}
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10">
                    <tr>
                      {pane.cols.map((c) => (
                        <th key={c} className="px-3 py-2 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {pane.rows.map((r, i) => (
                      <tr key={i}>
                        {pane.cols.map((c) => (
                          <td
                            key={c}
                            className="max-w-[140px] truncate px-3 py-1.5 font-mono"
                          >
                            {r[c] === null || r[c] === undefined
                              ? "NULL"
                              : String(r[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Transformation History */}
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-emerald-200" />
          <h2 className="text-base font-semibold text-white">
            Transformation &amp; Version History
          </h2>
        </div>

        {history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            No cleaning operations applied to this dataset yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-white/[0.08]">
            {history.map((op) => (
              <div
                key={op.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-white">
                      {op.operation_name}
                    </span>
                    <Badge variant="info">v{op.version_number}</Badge>
                    <Badge
                      variant={
                        op.status === "failed" ? "danger" : "success"
                      }
                      className="capitalize"
                    >
                      {op.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    By {op.user_name || "System"} • {op.affected_rows} rows
                    affected • {formatDate(op.executed_at)}
                  </p>
                </div>

                {canEdit &&
                  detail &&
                  op.version_number !== detail.current_version && (
                    <Button
                      variant="outline"
                      onClick={() => handleRestore(op.version_number)}
                      disabled={busy}
                      className="text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore v{op.version_number}
                    </Button>
                  )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

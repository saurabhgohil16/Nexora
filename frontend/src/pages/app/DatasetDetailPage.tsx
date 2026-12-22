import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  GitCommit,
  Plus,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { CountUp } from "@/components/ui/PulseMetricStats";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import { formatBytes, formatDate } from "@/utils/format";

export function DatasetDetailPage() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [activeTab, setActiveTab] = useState<"preview" | "schema" | "versions">(
    "preview"
  );
  const [previewPage, setPreviewPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [versionNote, setVersionNote] = useState("");
  const [creatingVersion, setCreatingVersion] = useState(false);

  const { data: detail, isLoading: detailLoading, isError: detailError } = useQuery({
    queryKey: ["dataset-detail", activeWorkspace?.id, datasetId],
    queryFn: () => datasetService.detail(activeWorkspace!.id, datasetId!),
    enabled: Boolean(activeWorkspace?.id && datasetId),
    refetchInterval: (q) =>
      q.state.data?.status === "pending" ||
      q.state.data?.status === "processing"
        ? 3000
        : false,
  });

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: [
      "dataset-preview",
      activeWorkspace?.id,
      datasetId,
      previewPage,
      pageSize,
    ],
    queryFn: () =>
      datasetService.preview(
        activeWorkspace!.id,
        datasetId!,
        previewPage,
        pageSize
      ),
    enabled: Boolean(
      activeWorkspace?.id &&
        datasetId &&
        detail?.status === "ready" &&
        activeTab === "preview"
    ),
  });

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !datasetId) return;
    setCreatingVersion(true);
    try {
      await datasetService.createVersion(
        activeWorkspace.id,
        datasetId,
        versionNote.trim() || undefined
      );
      setVersionNote("");
      await queryClient.invalidateQueries({
        queryKey: ["dataset-detail", activeWorkspace.id, datasetId],
      });
    } finally {
      setCreatingVersion(false);
    }
  };

  if (detailError) {
    return (
      <Card className="p-8 text-center text-sm font-medium text-rose-200">
        Unable to load dataset details. Please return to Datasets and try again.
      </Card>
    );
  }

  if (detailLoading || !detail) {
    return (
      <GlobalLoader mode="section" message="Loading dataset details..." />
    );
  }

  const schemaMap = new Map(
    (detail.schema_json || []).map((col) => [col.name, col])
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/app/datasets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Datasets
          </Link>
          <div className="mt-1.5 flex items-center gap-3">
            <h1 className="text-[26px] font-semibold tracking-tight text-white">
              {detail.name}
            </h1>
            <Badge
              variant={
                detail.status === "ready"
                  ? "success"
                  : detail.status === "failed"
                    ? "danger"
                    : "info"
              }
              className="capitalize"
            >
              {detail.status}
            </Badge>
          </div>
          <p className="mt-0.5 font-mono text-xs text-slate-400">
            {detail.original_filename} • {detail.file_format.toUpperCase()} • v
            {detail.current_version} • Uploaded {formatDate(detail.created_at)}
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() =>
            activeWorkspace &&
            datasetService.download(
              activeWorkspace.id,
              detail.id,
              detail.original_filename
            )
          }
        >
          <Download className="h-4 w-4" />
          Download Original
        </Button>
      </div>

      {detail.processing_error && (
        <div className="rounded-xl border border-[#991b1b]/25 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200">
          Processing Error: {detail.processing_error}
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
          <p className="text-xs font-medium text-slate-400">Rows</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {detail.row_count !== null && detail.row_count !== undefined ? (
              <CountUp value={detail.row_count} />
            ) : (
              "—"
            )}
          </p>
        </Card>
        <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
          <p className="text-xs font-medium text-slate-400">Columns</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {detail.column_count !== null && detail.column_count !== undefined ? (
              <CountUp value={detail.column_count} />
            ) : (
              "—"
            )}
          </p>
        </Card>
        <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
          <p className="text-xs font-medium text-slate-400">File Size</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {formatBytes(detail.file_size_bytes)}
          </p>
        </Card>
        <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
          <p className="text-xs font-medium text-slate-400">Missing Values</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {detail.profiling_summary ? (
              <>
                <CountUp value={detail.profiling_summary.missing_pct} decimals={1} />%
              </>
            ) : (
              "—"
            )}
          </p>
        </Card>
        <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
          <p className="text-xs font-medium text-slate-400">Duplicate Rows</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {detail.profiling_summary?.duplicate_rows !== undefined &&
            detail.profiling_summary?.duplicate_rows !== null ? (
              <CountUp value={detail.profiling_summary.duplicate_rows} />
            ) : (
              "—"
            )}
          </p>
        </Card>
      </div>

      {/* Tab Switcher */}
      <SquashSegmentedToggle
        ariaLabel="Dataset detail view"
        layoutId="dataset-detail-tabs"
        size="md"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: "preview", label: "Spreadsheet Preview" },
          { value: "schema", label: "Column Schema & Profiling" },
          { value: "versions", label: `Versions (${detail.versions.length})` },
        ]}
      />

      {/* Tab 1: Spreadsheet Preview */}
      {activeTab === "preview" && (
        <Card className="overflow-hidden p-0">
          {detail.status !== "ready" ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Preview is available once dataset processing completes.
            </div>
          ) : previewLoading || !preview ? (
            <GlobalLoader mode="section" message="Loading paginated slice..." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-white/10 bg-white/[0.055]">
                    <tr>
                      <th className="sticky left-0 z-10 w-14 border-r border-white/10 bg-white/[0.055] px-3 py-3 text-center font-mono text-[11px] font-semibold text-slate-400">
                        #
                      </th>
                      {preview.columns.map((col) => {
                        const meta = schemaMap.get(col);
                        return (
                          <th
                            key={col}
                            className="min-w-[150px] border-r border-white/10 px-3.5 py-2.5 align-top"
                          >
                            <div className="font-semibold text-white">
                              {col}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-200">
                                {meta?.semantic_type || "string"}
                              </span>
                              {meta && meta.missing_count > 0 && (
                                <span className="font-mono text-[10px] text-amber-200">
                                  {meta.missing_count} null
                                </span>
                              )}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {preview.rows.map((row) => (
                      <tr
                        key={row.row_number}
                        className="hover:bg-white/[0.06]"
                      >
                        <td className="sticky left-0 z-10 border-r border-white/10 bg-white/[0.04] px-3 py-2.5 text-center font-mono text-[11px] text-slate-400 tabular-nums">
                          {row.row_number}
                        </td>
                        {preview.columns.map((col) => {
                          const val = row.data[col];
                          const isMissing = val === null || val === undefined;
                          return (
                            <td
                              key={col}
                              className="max-w-[260px] truncate border-r border-white/10 px-3.5 py-2.5 font-mono text-xs text-white tabular-nums"
                            >
                              {isMissing ? (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                  NULL
                                </span>
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-xs text-slate-400 sm:flex-row">
                <div className="flex items-center gap-3">
                  <span className="tabular-nums">
                    Page {preview.page} of {preview.total_pages} (
                    {preview.total_rows.toLocaleString()} total rows)
                  </span>
                  <GlassSelect
                    ariaLabel="Rows per page"
                    value={String(pageSize)}
                    onChange={(val) => {
                      setPageSize(Number(val));
                      setPreviewPage(1);
                    }}
                    className="w-28"
                    triggerClassName="h-8 rounded-full px-2.5 text-xs"
                    options={[
                      { value: "25", label: "25 rows" },
                      { value: "50", label: "50 rows" },
                      { value: "100", label: "100 rows" },
                    ]}
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/[0.12] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#10B981] px-2.5 text-xs font-semibold text-[#032218] tabular-nums">
                    {preview.page}
                  </span>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={previewPage >= preview.total_pages}
                    onClick={() => setPreviewPage((p) => p + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/[0.12] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* Tab 2: Column Schema & Profiling */}
      {activeTab === "schema" && (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Column</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5 text-right">Missing</th>
                  <th className="px-4 py-3.5 text-right">Unique</th>
                  <th className="px-4 py-3.5">Stats / samples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {(detail.schema_json || []).map((col) => (
                  <tr key={col.name} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 font-medium text-white">
                      {col.name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs text-sky-200">
                        {col.semantic_type} ({col.dtype})
                      </span>
                    </td>
                    <td className="nx-num px-4 py-3 font-mono text-xs text-slate-300">
                      {col.missing_count} ({col.missing_pct}%)
                    </td>
                    <td className="nx-num px-4 py-3 font-mono text-xs text-slate-300">
                      {col.unique_count.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {col.mean !== undefined && col.mean !== null
                        ? `min: ${col.min} • max: ${col.max} • mean: ${col.mean}`
                        : col.sample_values.join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tab 3: Versions */}
      {activeTab === "versions" && (
        <Card className="p-6 space-y-5">
          {canEdit && (
            <form
              onSubmit={handleCreateVersion}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="text"
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder="Version snapshot note (optional)..."
                className="h-10 flex-1 rounded-[10px] border border-white/15 px-3.5 text-sm focus:border-emerald-400 focus:outline-none"
              />
              <Button
                type="submit"
                variant="primary"
                disabled={creatingVersion}
              >
                <Plus className="h-4 w-4" />
                {creatingVersion ? "Creating..." : "Create Version Snapshot"}
              </Button>
            </form>
          )}

          <div className="divide-y divide-white/[0.08]">
            {detail.versions.map((ver) => (
              <div
                key={ver.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <GitCommit className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Version v{ver.version_number}
                      {ver.version_number === detail.current_version && (
                        <Badge variant="success" className="ml-2">
                          Current
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">
                      {ver.note || "Dataset snapshot"} •{" "}
                      {formatDate(ver.created_at)}
                    </p>
                  </div>
                </div>
                <div className="font-mono text-xs text-slate-300 tabular-nums">
                  {ver.row_count?.toLocaleString() ?? "—"} rows ×{" "}
                  {ver.column_count ?? "—"} cols •{" "}
                  {formatBytes(ver.file_size_bytes)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

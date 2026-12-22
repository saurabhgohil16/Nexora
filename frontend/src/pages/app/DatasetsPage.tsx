import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UploadDatasetModal } from "@/components/datasets/UploadDatasetModal";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ButtonHoldAndRelease } from "@/components/ui/hold-and-release-button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import type { DatasetItem, DatasetStatus } from "@/types/dataset";
import { formatBytes, formatDate } from "@/utils/format";

const statusBadgeMap: Record<
  DatasetStatus,
  "success" | "info" | "warning" | "danger"
> = {
  ready: "success",
  processing: "info",
  pending: "warning",
  failed: "danger",
};

export function DatasetsPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<DatasetStatus | "">("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(
    () => searchParams.get("upload") === "1"
  );

  useEffect(() => {
    if (searchParams.get("upload") === "1") {
      setUploadOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete("upload");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [renameTarget, setRenameTarget] = useState<DatasetItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DatasetItem | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: [
      "datasets",
      activeWorkspace?.id,
      search,
      formatFilter,
      statusFilter,
      sortBy,
      sortDir,
      page,
    ],
    queryFn: () =>
      datasetService.list(activeWorkspace!.id, {
        search,
        file_format: formatFilter,
        status: statusFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 10,
      }),
    enabled: Boolean(activeWorkspace?.id),
  });

  const invalidateDatasets = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["datasets", activeWorkspace?.id],
    });
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !renameTarget || !renameValue.trim()) return;
    await datasetService.rename(
      activeWorkspace.id,
      renameTarget.id,
      renameValue.trim()
    );
    await invalidateDatasets();
    setRenameTarget(null);
  };

  const handleDelete = async () => {
    if (!activeWorkspace || !deleteTarget) return;
    await datasetService.remove(activeWorkspace.id, deleteTarget.id);
    await invalidateDatasets();
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div data-tour="datasets-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Datasets
            </h1>
            <ContextualHelp
              title="Dataset Management"
              purpose="Upload, validate, profile, and version CSV, XLSX, and XLS datasets scoped to your workspace."
              whenToUse="Start here whenever you bring raw tabular data into NEXORA for cleaning, quality checks, EDA, or modeling."
              example="Upload sales_2025.csv (up to 50 MB), then click any row to inspect its spreadsheet preview and schema."
              academySlug="dataset-upload-and-management"
            />
          </div>
          <p className="text-sm text-slate-400">
            Upload, profile, preview, and version CSV and Excel datasets in{" "}
            <span className="font-medium text-white">
              {activeWorkspace?.name}
            </span>
            .
          </p>
        </div>

        {canEdit && (
          <div data-tour="datasets-upload-btn">
            <UploadDatasetModal
              open={uploadOpen}
              workspaceId={activeWorkspace?.id}
              onClose={() => setUploadOpen(false)}
              layoutId="nexora-datasets-upload-screen"
              trigger={
                <span
                  onClick={() => setUploadOpen(true)}
                  className="sq-btn relative isolate inline-flex items-center justify-center gap-2 overflow-hidden rounded-full bg-[#10B981] px-5 py-2.5 text-sm leading-[1.4] font-semibold text-[#032218] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.14)] transition-colors hover:bg-[#34D399]"
                >
                  <Plus className="h-4 w-4" />
                  Upload Dataset
                </span>
              }
            />
          </div>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by dataset name or filename..."
              className="h-9 w-full rounded-full border border-white/15 bg-white/[0.055] pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white/[0.08] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <GlassSelect
              ariaLabel="Filter by format"
              value={formatFilter}
              onChange={(val) => {
                setFormatFilter(val);
                setPage(1);
              }}
              className="w-32"
              triggerClassName="h-9 rounded-full px-3.5 text-xs font-medium text-slate-200"
              options={[
                { value: "", label: "All Formats" },
                { value: "csv", label: "CSV" },
                { value: "xlsx", label: "XLSX" },
                { value: "xls", label: "XLS" },
              ]}
            />

            <GlassSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as DatasetStatus | "");
                setPage(1);
              }}
              className="w-36"
              triggerClassName="h-9 rounded-full px-3.5 text-xs font-medium text-slate-200"
              options={[
                { value: "", label: "All Statuses" },
                { value: "ready", label: "Ready" },
                { value: "processing", label: "Processing" },
                { value: "failed", label: "Failed" },
              ]}
            />

            <GlassSelect
              ariaLabel="Sort datasets"
              value={`${sortBy}:${sortDir}`}
              onChange={(val) => {
                const [col, dir] = val.split(":");
                setSortBy(col);
                setSortDir(dir as "asc" | "desc");
                setPage(1);
              }}
              className="w-40"
              triggerClassName="h-9 rounded-full px-3.5 text-xs font-medium text-slate-200"
              options={[
                { value: "created_at:desc", label: "Newest First" },
                { value: "created_at:asc", label: "Oldest First" },
                { value: "name:asc", label: "Name (A–Z)" },
                { value: "row_count:desc", label: "Most Rows" },
                { value: "file_size_bytes:desc", label: "Largest File" },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Table Card */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Dataset</th>
                <th className="px-4 py-3.5">Format</th>
                <th className="px-4 py-3.5 text-right">Rows</th>
                <th className="px-4 py-3.5 text-right">Cols</th>
                <th className="px-4 py-3.5 text-right">Size</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Created</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-4">
                    <GlobalLoader
                      mode="section"
                      message="Loading workspace datasets..."
                    />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-sm font-medium text-rose-200"
                  >
                    Failed to load workspace datasets. Please retry.
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <Database className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-white">
                      No datasets found
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload a CSV, XLSX, or XLS file to inspect schema and
                      preview rows.
                    </p>
                  </td>
                </tr>
              ) : (
                data.items.map((ds) => (
                  <tr
                    key={ds.id}
                    className="transition-colors hover:bg-white/[0.06]"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/app/datasets/${ds.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                          <FileSpreadsheet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white group-hover:text-[#0f766e]">
                            {ds.name}
                          </p>
                          <p className="truncate font-mono text-[11px] text-slate-400">
                            {ds.original_filename} • v{ds.current_version}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md bg-white/[0.055] px-2 py-0.5 font-mono text-xs font-semibold uppercase text-slate-200">
                        {ds.file_format}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-white">
                      {ds.row_count?.toLocaleString() ?? "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-white">
                      {ds.column_count ?? "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-300">
                      {formatBytes(ds.file_size_bytes)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={statusBadgeMap[ds.status]}
                        className="capitalize"
                      >
                        {ds.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums">
                      {formatDate(ds.created_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/app/datasets/${ds.id}`}
                          title="View & Preview"
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/[0.06] hover:text-[#0f766e]"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          title="Download Original"
                          onClick={() =>
                            activeWorkspace &&
                            datasetService.download(
                              activeWorkspace.id,
                              ds.id,
                              ds.original_filename
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/[0.06] hover:text-white"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              title="Rename"
                              onClick={() => {
                                setRenameTarget(ds);
                                setRenameValue(ds.name);
                              }}
                              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/[0.06] hover:text-white"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={() => setDeleteTarget(ds)}
                              className="rounded-lg p-1.5 text-rose-200 hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-xs text-slate-400">
            <span className="tabular-nums">
              Showing page {data.page} of {data.total_pages} ({data.total}{" "}
              datasets)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/[0.12] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#10B981] px-2.5 text-xs font-semibold text-[#032218] tabular-nums">
                {data.page}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={page >= data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/[0.12] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* Rename Modal */}
      {renameTarget &&
        createPortal(
          <div className="nexora-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
            <div className="nexora-modal-panel w-full max-w-sm rounded-[22px] border border-white/15 bg-[#0d141a] p-6 text-slate-100 shadow-2xl">
              <h2 className="text-lg font-semibold text-white">
                Rename Dataset
              </h2>
              <form onSubmit={handleRename} className="mt-4 space-y-4">
                <input
                  type="text"
                  required
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-white/15 bg-white/[0.05] px-3.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRenameTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary">
                    Save Name
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div className="nexora-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
            <div className="nexora-modal-panel w-full max-w-sm rounded-[22px] border border-white/15 bg-[#0d141a] p-6 text-slate-100 shadow-2xl">
              <h2 className="text-lg font-semibold text-white">
                Delete Dataset?
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                This will permanently remove{" "}
                <span className="font-semibold text-white">
                  {deleteTarget.name}
                </span>{" "}
                and all stored versions.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <ButtonHoldAndRelease
                  label="Hold to Delete"
                  holdingLabel="Keep holding..."
                  onHoldComplete={handleDelete}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

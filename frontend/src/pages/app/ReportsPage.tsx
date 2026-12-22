import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import { Download, FileText } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import { biReportService } from "@/services/biReportService";
import { datasetService } from "@/services/datasetService";
import { mlService } from "@/services/mlService";
import { formatDate } from "@/utils/format";

export function ReportsPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<"pdf" | "xlsx" | "csv">("pdf");
  const [datasetId, setDatasetId] = useState("");
  const [sections, setSections] = useState({
    include_metadata: true,
    include_quality: true,
    include_eda: true,
    include_visualizations: true,
    include_pipelines: true,
    include_ml: true,
  });
  const [generating, setGenerating] = useState(false);

  const [selectedModelId, setSelectedModelId] = useState("");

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
    if (!datasetId && readyDatasets.length > 0) {
      setDatasetId(readyDatasets[0].id);
    }
  }, [readyDatasets, datasetId]);

  const { data: models = [] } = useQuery({
    queryKey: ["ml-models", activeWorkspace?.id],
    queryFn: () => mlService.listModels(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ["reports-history", activeWorkspace?.id],
    queryFn: () => biReportService.listReports(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setGenerating(true);
    try {
      await biReportService.exportReport(activeWorkspace.id, {
        title,
        report_format: format,
        dataset_id: datasetId || null,
        ...sections,
      });
      await queryClient.invalidateQueries({
        queryKey: ["reports-history", activeWorkspace.id],
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleExportModelEval = () => {
    const model = models.find((m) => m.id === selectedModelId) || models[0];
    if (!model) return;
    const blob = new Blob([JSON.stringify(model, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${model.name.toLowerCase().replace(/\s+/g, "_")}_evaluation.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div data-tour="reports-header">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[28px] font-semibold tracking-tight text-white">
            Reports Center
          </h1>
          <ContextualHelp
            title="Reports Center & Exports"
            purpose="Generate branded PDF analytical reports, multi-sheet Excel workbooks, CSV summaries, and ML evaluation exports from real workspace records."
            whenToUse="Use to share validated dataset quality, EDA summaries, pipeline history, and model metrics with stakeholders."
            academySlug="reports-and-exports"
          />
        </div>
        <p className="text-sm text-slate-400">
          Generate and export branded PDF analytical reports, multi-sheet Excel
          workbooks, CSV summaries, and ML evaluations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Build Analytical Report
            </h2>
          </div>

          <form onSubmit={handleGenerate} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Report Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="NEXORA Analytical Report"
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200">
                  Export Format
                </label>
                <GlassSelect
                  ariaLabel="Export format"
                  value={format}
                  onChange={(val) =>
                    setFormat(val as "pdf" | "xlsx" | "csv")
                  }
                  className="mt-1.5"
                  options={[
                    { value: "pdf", label: "PDF Analytical Report" },
                    { value: "xlsx", label: "Excel Workbook (.xlsx)" },
                    { value: "csv", label: "CSV Summary (.csv)" },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200">
                Primary Dataset (Optional)
              </label>
              <GlassSelect
                ariaLabel="Primary dataset"
                value={datasetId}
                onChange={setDatasetId}
                className="mt-1.5"
                options={[
                  { value: "", label: "Workspace Overview Only" },
                  ...readyDatasets.map((ds) => ({
                    value: ds.id,
                    label: `${ds.name} (v${ds.current_version})`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200">
                Included Sections
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5 text-xs">
                {(
                  [
                    ["include_metadata", "Dataset Metadata"],
                    ["include_quality", "Data Quality Results"],
                    ["include_eda", "EDA & Statistical Summary"],
                    ["include_visualizations", "Saved Visualizations"],
                    ["include_pipelines", "Pipeline Executions"],
                    ["include_ml", "ML Model Evaluations"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={sections[key]}
                      onChange={(e) =>
                        setSections((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" variant="primary" disabled={generating}>
              {generating ? (
                <GlobalLoader
                  mode="inline"
                  size="sm"
                  tone="inverse"
                  message="Generating Report..."
                />
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Generate &amp; Download Report
                </>
              )}
            </Button>
          </form>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          {/* Model Evaluation Export */}
          <Card className="p-6">
            <h2 className="text-base font-semibold text-white">
              Export ML Model Evaluation
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Download full hyperparameters, feature schema, confusion matrix,
              and evaluation metrics.
            </p>
            <div className="mt-4 flex gap-2">
              <GlassSelect
                ariaLabel="Trained model"
                value={selectedModelId || models[0]?.id || ""}
                onChange={setSelectedModelId}
                placeholder="No trained models"
                className="flex-1"
                triggerClassName="text-xs"
                options={models.map((m) => ({
                  value: m.id,
                  label: `${m.name} (${m.algorithm})`,
                }))}
              />
              <Button
                variant="outline"
                disabled={models.length === 0}
                onClick={handleExportModelEval}
              >
                <Download className="h-4 w-4" />
                Export JSON
              </Button>
            </div>
          </Card>

          {/* Report History */}
          <Card className="p-6">
            <h2 className="text-base font-semibold text-white">
              Generated Reports ({reports.length})
            </h2>
            {reportsLoading ? (
              <GlobalLoader mode="section" message="Loading report history..." />
            ) : reports.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                No reports exported yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-white/[0.08]">
                {reports.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{r.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDate(r.created_at)}
                      </p>
                    </div>
                    <Badge variant="info" className="uppercase">
                      {r.report_format}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

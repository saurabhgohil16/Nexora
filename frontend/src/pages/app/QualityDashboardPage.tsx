import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { CountUp } from "@/components/ui/PulseMetricStats";
import { useWorkspace } from "@/context/WorkspaceContext";
import { cleaningService } from "@/services/cleaningService";
import { datasetService } from "@/services/datasetService";

export function QualityDashboardPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [assessing, setAssessing] = useState(false);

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

  const { data: report, isLoading, isError } = useQuery({
    queryKey: ["quality-report", activeWorkspace?.id, selectedDatasetId],
    queryFn: () =>
      cleaningService.getQuality(activeWorkspace!.id, selectedDatasetId),
    enabled: Boolean(activeWorkspace?.id && selectedDatasetId),
  });

  const handleReassess = async () => {
    if (!activeWorkspace || !selectedDatasetId) return;
    setAssessing(true);
    try {
      await cleaningService.assessQuality(
        activeWorkspace.id,
        selectedDatasetId
      );
      await queryClient.invalidateQueries({
        queryKey: ["quality-report", activeWorkspace.id, selectedDatasetId],
      });
    } finally {
      setAssessing(false);
    }
  };

  // Segmented 20-block semi-circular arc gauge (inspired by Refer/2.jpg)
  const segments = 20;
  const filledCount = report
    ? Math.round((report.overall_score / 100) * segments)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div data-tour="quality-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Data Quality Engine
            </h1>
            <ContextualHelp
              title="Data Quality Engine"
              purpose="Evaluates completeness, uniqueness, validity, consistency, and data type correctness with reproducible scoring rules."
              whenToUse="Run after uploading a dataset or after cleaning to verify improvements and inspect column-level issues."
              example="Review missing-value percentages and IQR outlier counts, then jump to Data Cleaning Studio to fix flagged columns."
              academySlug="data-quality-guide"
            />
          </div>
          <p className="text-sm text-slate-400">
            Automated scoring across completeness, uniqueness, validity,
            consistency, and type correctness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <GlassSelect
            ariaLabel="Select dataset"
            value={selectedDatasetId}
            onChange={setSelectedDatasetId}
            placeholder="No ready datasets"
            options={readyDatasets.map((ds) => ({
              value: ds.id,
              label: `${ds.name} (v${ds.current_version})`,
            }))}
            className="min-w-[220px] sm:w-auto"
            triggerClassName="rounded-full px-4 font-medium"
          />

          <Button
            variant="accent"
            disabled={!selectedDatasetId || assessing}
            onClick={handleReassess}
          >
            {assessing ? (
              <GlobalLoader mode="inline" size="sm" tone="inverse" message="Assessing..." />
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Assess Quality
              </>
            )}
          </Button>
        </div>
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm font-medium text-rose-200">
          Failed to compute data quality report. Please try again.
        </Card>
      ) : isLoading ? (
        <Card className="p-6">
          <GlobalLoader mode="section" message="Computing quality metrics..." />
        </Card>
      ) : !report ? (
        <Card className="p-10 text-center text-sm text-slate-400">
          Upload a dataset to view its data quality report.
        </Card>
      ) : (
        <>
          {/* Top Row: Segmented Arc Gauge + 4 KPIs */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="flex flex-col items-center justify-center p-6 lg:col-span-4">
              <span className="text-sm font-semibold text-white">
                Overall Quality Score
              </span>

              <div className="relative mt-4 flex flex-col items-center">
                <svg viewBox="0 0 220 120" className="w-56">
                  {Array.from({ length: segments }).map((_, i) => {
                    const angle = Math.PI + (i / (segments - 1)) * Math.PI;
                    const x1 = 110 + Math.cos(angle) * 76;
                    const y1 = 105 + Math.sin(angle) * 76;
                    const x2 = 110 + Math.cos(angle) * 96;
                    const y2 = 105 + Math.sin(angle) * 96;
                    const isFilled = i < filledCount;
                    const color = isFilled
                      ? i < 10
                        ? "#22C3E6"
                        : "#5EEAD4"
                      : "rgba(255,255,255,0.1)";
                    return (
                      <line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={color}
                        strokeWidth={7}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
                <div className="-mt-12 text-center">
                  <div className="text-4xl font-bold tabular-nums text-white">
                    <CountUp value={report.overall_score} decimals={1} />
                  </div>
                  <div className="text-xs text-slate-400">
                    out of 100 • v{report.version_number}
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-4 lg:col-span-8">
              <Card className="p-5 flex flex-col justify-between transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
                <span className="text-xs font-semibold text-slate-400">
                  Missing Values
                </span>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums text-white">
                    <CountUp value={report.missing_pct} decimals={1} />%
                  </span>
                  <Badge variant={report.missing_pct > 5 ? "warning" : "success"}>
                    Completeness {report.completeness_score}%
                  </Badge>
                </div>
              </Card>

              <Card className="p-5 flex flex-col justify-between transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
                <span className="text-xs font-semibold text-slate-400">
                  Duplicate Rows
                </span>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums text-white">
                    <CountUp value={report.duplicate_pct} decimals={1} />%
                  </span>
                  <Badge
                    variant={report.duplicate_pct > 0 ? "warning" : "success"}
                  >
                    Uniqueness {report.uniqueness_score}%
                  </Badge>
                </div>
              </Card>

              <Card className="p-5 flex flex-col justify-between transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
                <span className="text-xs font-semibold text-slate-400">
                  Invalid Values
                </span>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums text-white">
                    <CountUp value={report.invalid_count} />
                  </span>
                  <Badge variant={report.invalid_count > 0 ? "danger" : "success"}>
                    Validity {report.validity_score}%
                  </Badge>
                </div>
              </Card>

              <Card className="p-5 flex flex-col justify-between transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
                <span className="text-xs font-semibold text-slate-400">
                  IQR Outliers Detected
                </span>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums text-white">
                    <CountUp value={report.outlier_count} />
                  </span>
                  <Badge variant="info">
                    Consistency {report.consistency_score}%
                  </Badge>
                </div>
              </Card>
            </div>
          </div>

          {/* 5-Dimension Breakdown */}
          <Card className="p-6">
            <h2 className="text-base font-semibold text-white">
              Quality Dimensions
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-5">
              {[
                { label: "Completeness (30%)", val: report.completeness_score },
                { label: "Uniqueness (20%)", val: report.uniqueness_score },
                { label: "Validity (20%)", val: report.validity_score },
                { label: "Consistency (15%)", val: report.consistency_score },
                { label: "Type Correctness (15%)", val: report.type_correctness_score },
              ].map((dim) => (
                <div key={dim.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      {dim.label}
                    </span>
                    <span className="font-semibold tabular-nums text-white">
                      {dim.val}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.10]">
                    <div
                      className="h-full rounded-full bg-[#10B981]"
                      style={{ width: `${Math.min(100, dim.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Column-Level Quality + Recommendations */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="overflow-hidden p-0 lg:col-span-7">
              <div className="border-b border-white/10 px-5 py-3.5">
                <h2 className="text-base font-semibold text-white">
                  Column-Level Quality
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.055] border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Column</th>
                      <th className="px-3 py-3 text-right">Missing</th>
                      <th className="px-3 py-3 text-right">Invalid</th>
                      <th className="px-3 py-3 text-right">Inconsistent</th>
                      <th className="px-3 py-3 text-right">Outliers</th>
                      <th className="px-4 py-3 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {report.column_metrics.map((cm) => (
                      <tr key={cm.column} className="hover:bg-white/[0.06]">
                        <td className="px-4 py-2.5 font-semibold text-white">
                          {cm.column}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {cm.missing_count} ({cm.missing_pct}%)
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {cm.invalid_count}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {cm.inconsistent_count}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {cm.outlier_count}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Badge
                            variant={
                              cm.quality_score >= 90
                                ? "success"
                                : cm.quality_score >= 70
                                  ? "warning"
                                  : "danger"
                            }
                          >
                            {cm.quality_score}%
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Quality Recommendations
                </h2>
                <Link
                  to="/app/cleaning"
                  className="text-xs font-semibold text-emerald-400 hover:underline"
                >
                  Open Studio →
                </Link>
              </div>

              {report.recommendations.length === 0 ? (
                <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/15 p-4 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  No critical quality issues detected.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {report.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.055] p-3"
                    >
                      {rec.severity === "high" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" />
                      ) : (
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      <div>
                        <p className="text-xs font-medium text-white">
                          {rec.message}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          Suggested: {rec.suggested_operation}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

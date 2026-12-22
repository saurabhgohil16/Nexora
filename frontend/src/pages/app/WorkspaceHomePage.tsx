import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Database,
  FileSpreadsheet,
  GitBranch,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { UploadDatasetModal } from "@/components/datasets/UploadDatasetModal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { CountUp } from "@/components/ui/PulseMetricStats";
import { SlitRiseText } from "@/components/ui/SlitRiseText";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { biReportService } from "@/services/biReportService";
import { formatDate } from "@/utils/format";

export function WorkspaceHomePage() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [days, setDays] = useState<number>(30);
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["bi-dashboard", activeWorkspace?.id, days],
    queryFn: () => biReportService.getDashboard(activeWorkspace!.id, days),
    enabled: Boolean(activeWorkspace?.id),
  });

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <SlitRiseText
            as="h1"
            text={`Good day, ${user?.full_name.split(" ")[0] ?? ""}`}
            splitBy="words"
            staggerDuration={0.05}
            trigger="mount"
            className="text-[28px] font-semibold tracking-tight text-white"
          />
          <p className="text-sm text-slate-400">
            Real-time intelligence &amp; engineering telemetry for{" "}
            <span className="font-medium text-white">
              {activeWorkspace?.name}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-3">
          <SquashSegmentedToggle
            ariaLabel="Dashboard date range"
            layoutId="overview-date-range-toggle"
            tone="light"
            value={days}
            onChange={setDays}
            options={[
              { label: "7d", value: 7 },
              { label: "30d", value: 30 },
              { label: "90d", value: 90 },
              { label: "All", value: 0 },
            ]}
          />

          <Link
            to="/app/reports"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#e8eef1] px-4 py-2 text-xs leading-[1.4] font-semibold text-[#0f171c] transition-colors hover:bg-white"
          >
            Reports center
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm font-medium text-rose-200">
          Failed to load workspace dashboard metrics. Please try again.
        </Card>
      ) : isLoading || !data ? (
        <Card reveal={false} className="p-8">
          <GlobalLoader
            mode="section"
            message="Aggregating workspace metrics..."
          />
        </Card>
      ) : (
        <>
          {/* Empty Workspace CTA Card (shown only when workspace has no datasets yet) */}
          {data.kpis.total_datasets === 0 && (
            <Card className="flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Upload your first dataset
                  </h2>
                  <p className="mt-1 max-w-xl text-sm leading-[1.45] text-slate-300">
                    Import a CSV or Excel file to unlock automated profiling,
                    data quality scoring, cleaning, EDA, visual pipelines, and
                    predictive ML models.
                  </p>
                </div>
              </div>
              <div className="flex w-full shrink-0 flex-wrap items-center gap-2.5 sm:w-auto">
                <UploadDatasetModal
                  open={uploadOpen}
                  workspaceId={activeWorkspace?.id}
                  onClose={() => setUploadOpen(false)}
                  layoutId="nexora-overview-upload-screen"
                  trigger={
                    <span
                      onClick={() => setUploadOpen(true)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-sm font-semibold text-[#032218] transition-colors hover:bg-[#34D399] sm:flex-none"
                    >
                      <UploadCloud className="h-4 w-4" />
                      Upload dataset
                    </span>
                  }
                />
                <Link
                  to="/app/academy"
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.1] hover:text-white sm:flex-none"
                >
                  Explore academy
                </Link>
              </div>
            </Card>
          )}

          {/* KPI Row (Corbel Signature Solid Pastel Tiles with Dark Ink) */}
          <div data-tour="dashboard-kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="cb-tile cb-sky flex flex-col justify-between gap-3 px-5 pb-4 pt-[18px]">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#14202a]/80">
                  Records processed
                </span>
                <Database className="h-4 w-4 text-[#14202a]/75" />
              </div>
              <div>
                <div className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums text-[#14202a]">
                  <CountUp value={data.kpis.total_records_processed} />
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#14202a]/70 tabular-nums">
                  Across {data.kpis.total_datasets} workspace datasets
                </p>
              </div>
              <Link
                to="/app/datasets"
                className="cb-tile-divider inline-flex items-center justify-between pt-2.5 text-[12.5px] font-semibold text-[#14202a]/80 hover:text-[#14202a]"
              >
                <span>See datasets</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>

            <article className="cb-tile cb-mint flex flex-col justify-between gap-3 px-5 pb-4 pt-[18px]">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#14202a]/80">
                  Avg data quality
                </span>
                <ShieldCheck className="h-4 w-4 text-[#14202a]/75" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums text-[#14202a]">
                    {data.kpis.average_quality_score !== null ? (
                      <>
                        <CountUp
                          value={data.kpis.average_quality_score}
                          decimals={
                            Number.isInteger(data.kpis.average_quality_score) ? 0 : 1
                          }
                        />
                        %
                      </>
                    ) : (
                      "—"
                    )}
                  </div>
                  <p className="mt-1.5 text-[12.5px] font-medium text-[#1b5e4a]">
                    {(data.kpis.average_quality_score ?? 0) >= 85
                      ? "Quality SLA met"
                      : "Needs review"}
                  </p>
                </div>
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 44 44"
                  aria-hidden="true"
                  className="shrink-0 -rotate-90"
                >
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="rgba(20,32,42,0.14)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="#14202a"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.min(100, Math.max(0, data.kpis.average_quality_score ?? 0)) * 1.068} 106.8`}
                  />
                </svg>
              </div>
              <Link
                to="/app/quality"
                className="cb-tile-divider inline-flex items-center justify-between pt-2.5 text-[12.5px] font-semibold text-[#14202a]/80 hover:text-[#14202a]"
              >
                <span>Open quality dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>

            <article className="cb-tile cb-lemon flex flex-col justify-between gap-3 px-5 pb-4 pt-[18px]">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#14202a]/80">
                  Pipeline executions
                </span>
                <GitBranch className="h-4 w-4 text-[#14202a]/75" />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums text-[#14202a]">
                    <CountUp value={data.kpis.total_pipeline_executions} />
                  </span>
                  <div className="flex gap-1.5 text-[11px] font-semibold tabular-nums">
                    <span className="rounded-full bg-white/60 px-2 py-0.5 text-[#1b5e4a]">
                      {data.kpis.successful_executions} ok
                    </span>
                    {data.kpis.failed_executions > 0 && (
                      <span className="rounded-full bg-white/60 px-2 py-0.5 text-[#8f3220]">
                        {data.kpis.failed_executions} err
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#14202a]/70">
                  Automated data workflows
                </p>
              </div>
              <Link
                to="/app/pipelines"
                className="cb-tile-divider inline-flex items-center justify-between pt-2.5 text-[12.5px] font-semibold text-[#14202a]/80 hover:text-[#14202a]"
              >
                <span>See pipelines</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>

            <article className="cb-tile cb-coral flex flex-col justify-between gap-3 px-5 pb-4 pt-[18px]">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#14202a]/80">
                  Charts and ML models
                </span>
                <BrainCircuit className="h-4 w-4 text-[#14202a]/75" />
              </div>
              <div>
                <div className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums text-[#14202a]">
                  <CountUp value={data.kpis.total_saved_visualizations} /> /{" "}
                  <CountUp value={data.kpis.total_trained_models} />
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#14202a]/70">
                  Saved visualizations and models
                </p>
              </div>
              <Link
                to="/app/ml"
                className="cb-tile-divider inline-flex items-center justify-between pt-2.5 text-[12.5px] font-semibold text-[#14202a]/80 hover:text-[#14202a]"
              >
                <span>Open predictive studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          </div>

          {/* Trend Charts Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">
                Dataset Upload Trends
              </h2>
              <div className="mt-4 h-52">
                {data.trends.dataset_uploads.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No uploads in selected period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trends.dataset_uploads}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                        vertical={false}
                      />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} allowDecimals={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke="#0f766e"
                        fill="#0f766e"
                        fillOpacity={0.18}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">
                Pipeline Execution Trends
              </h2>
              <div className="mt-4 h-52">
                {data.trends.pipeline_executions.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No pipeline runs in selected period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.trends.pipeline_executions}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                        vertical={false}
                      />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="completed" fill="#108A58" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="failed" fill="#D94E41" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">
                Data Quality Score Trends
              </h2>
              <div className="mt-4 h-52">
                {data.trends.quality_scores.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No quality assessments yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.trends.quality_scores}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                        vertical={false}
                      />
                      <XAxis dataKey="dataset_name" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#0369a1"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </div>

          {/* Bottom Lists Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Recent Datasets + Models */}
            <Card className="p-5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Recent Datasets
                </h2>
                <Link
                  to="/app/datasets"
                  className="text-xs font-semibold text-emerald-400 hover:underline"
                >
                  View All
                </Link>
              </div>
              <div className="mt-3 divide-y divide-white/[0.08]">
                {data.recent_datasets.length === 0 ? (
                  <p className="py-4 text-xs text-slate-400">
                    No datasets uploaded yet.
                  </p>
                ) : (
                  data.recent_datasets.map((ds) => (
                    <Link
                      key={ds.id}
                      to={`/app/datasets/${ds.id}`}
                      className="flex items-center justify-between py-2.5 hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="truncate text-xs font-semibold text-white">
                          {ds.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {ds.row_count?.toLocaleString() ?? "—"} rows
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            {/* Model Performance Summaries */}
            <Card className="p-5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Model Performance
                </h2>
                <Link
                  to="/app/ml"
                  className="text-xs font-semibold text-emerald-400 hover:underline"
                >
                  Open ML
                </Link>
              </div>
              <div className="mt-3 divide-y divide-white/[0.08]">
                {data.model_summaries.length === 0 ? (
                  <p className="py-4 text-xs text-slate-400">
                    No ML models trained yet.
                  </p>
                ) : (
                  data.model_summaries.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {m.name}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {m.algorithm}
                        </p>
                      </div>
                      <Badge variant={m.status === "ready" ? "success" : "info"}>
                        {m.primary_metric !== null
                          ? m.task_type === "regression"
                            ? `R² ${m.primary_metric}`
                            : `Acc ${m.primary_metric}`
                          : m.status}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Recent Activities */}
            <Card className="p-5 lg:col-span-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Recent Activity
                </h2>
              </div>
              <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto">
                {data.recent_activities.length === 0 ? (
                  <p className="py-4 text-xs text-slate-400">
                    No activity recorded yet.
                  </p>
                ) : (
                  data.recent_activities.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl border border-white/10 bg-white/[0.055] p-2.5 text-xs"
                    >
                      <p className="font-medium text-white">
                        {act.description}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {act.user_name || "System"} •{" "}
                        {formatDate(act.created_at)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { CountUp } from "@/components/ui/PulseMetricStats";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import { edaVisualizationService } from "@/services/edaVisualizationService";

export function EdaPage() {
  const { activeWorkspace } = useWorkspace();
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [corrMethod, setCorrMethod] = useState<"pearson" | "spearman">(
    "pearson"
  );
  const [histCol, setHistCol] = useState("");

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

  const { data: eda, isLoading, isError } = useQuery({
    queryKey: ["eda-report", activeWorkspace?.id, selectedDatasetId],
    queryFn: () =>
      edaVisualizationService.getEda(activeWorkspace!.id, selectedDatasetId),
    enabled: Boolean(activeWorkspace?.id && selectedDatasetId),
  });

  const histKeys = Object.keys(eda?.distributions.histograms || {});
  useEffect(() => {
    if (histKeys.length > 0 && (!histCol || !histKeys.includes(histCol))) {
      setHistCol(histKeys[0]);
    }
  }, [histKeys, histCol]);

  const corrData = eda?.correlations[corrMethod];

  return (
    <div className="space-y-6">
      <div data-tour="eda-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Exploratory Data Analysis
            </h1>
            <ContextualHelp
              title="Exploratory Data Analysis (EDA)"
              purpose="Computes exact numerical statistics (mean, median, IQR, std), categorical frequencies, missing-value counts, histograms, and Pearson/Spearman correlations."
              whenToUse="Use to understand feature distributions, spot skewed columns, and identify strong predictors before building charts or ML models."
              academySlug="exploratory-data-analysis-guide"
            />
          </div>
          <p className="text-sm text-slate-400">
            Statistical profiling, correlations, missing values, and
            distributions computed from your dataset.
          </p>
        </div>

        <GlassSelect
          ariaLabel="Select dataset"
          value={selectedDatasetId}
          onChange={setSelectedDatasetId}
          placeholder="No ready datasets"
          options={readyDatasets.map((ds) => ({
            value: ds.id,
            label: `${ds.name} (v${ds.current_version})`,
          }))}
          className="min-w-[240px] sm:w-auto"
          triggerClassName="rounded-full px-4 font-medium"
        />
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm font-medium text-rose-200">
          Failed to compute Exploratory Data Analysis. Please try again.
        </Card>
      ) : isLoading ? (
        <Card className="p-6">
          <GlobalLoader mode="section" message="Computing statistical summary..." />
        </Card>
      ) : !eda ? (
        <Card className="p-10 text-center text-sm text-slate-400">
          Upload a dataset to run Exploratory Data Analysis.
        </Card>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
              <p className="text-xs font-medium text-slate-400">Rows</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
                <CountUp value={eda.summary.row_count} />
              </p>
            </Card>
            <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
              <p className="text-xs font-medium text-slate-400">Columns</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
                <CountUp value={eda.summary.column_count} />
              </p>
            </Card>
            <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
              <p className="text-xs font-medium text-slate-400">Numeric</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
                <CountUp value={eda.summary.numeric_columns} />
              </p>
            </Card>
            <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
              <p className="text-xs font-medium text-slate-400">Categorical</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
                <CountUp value={eda.summary.categorical_columns} />
              </p>
            </Card>
            <Card className="p-4 transition-[border-color,background-color] duration-200 hover:border-white/20 hover:bg-white/[0.06]">
              <p className="text-xs font-medium text-slate-400">Missing %</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
                <CountUp value={eda.summary.missing_pct} decimals={1} />%
              </p>
            </Card>
          </div>

          {/* Numerical Statistics */}
          {eda.numerical_stats.length > 0 && (
            <Card className="overflow-hidden p-0">
              <div className="border-b border-white/10 px-5 py-3.5">
                <h2 className="text-base font-semibold text-white">
                  Numerical Statistics
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-white/[0.055] text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Column</th>
                      <th className="px-3 py-3 text-right">Mean</th>
                      <th className="px-3 py-3 text-right">Median</th>
                      <th className="px-3 py-3 text-right">Mode</th>
                      <th className="px-3 py-3 text-right">Min</th>
                      <th className="px-3 py-3 text-right">Max</th>
                      <th className="px-3 py-3 text-right">Std Dev</th>
                      <th className="px-3 py-3 text-right">Variance</th>
                      <th className="px-3 py-3 text-right">Q1 / Q3</th>
                      <th className="px-4 py-3 text-right">IQR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] font-mono tabular-nums">
                    {eda.numerical_stats.map((s) => (
                      <tr key={s.column} className="hover:bg-white/[0.06]">
                        <td className="px-4 py-2.5 font-sans font-semibold text-white">
                          {s.column}
                        </td>
                        <td className="px-3 py-2.5 text-right">{s.mean}</td>
                        <td className="px-3 py-2.5 text-right">{s.median}</td>
                        <td className="px-3 py-2.5 text-right">
                          {s.mode ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">{s.min}</td>
                        <td className="px-3 py-2.5 text-right">{s.max}</td>
                        <td className="px-3 py-2.5 text-right">{s.std_dev}</td>
                        <td className="px-3 py-2.5 text-right">{s.variance}</td>
                        <td className="px-3 py-2.5 text-right">
                          {s.q1} / {s.q3}
                        </td>
                        <td className="px-4 py-2.5 text-right">{s.iqr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Distributions + Missing Values */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Distribution Histogram */}
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Distribution Histogram
                </h2>
                {histKeys.length > 0 && (
                  <GlassSelect
                    ariaLabel="Distribution column"
                    value={histCol}
                    onChange={setHistCol}
                    className="w-44"
                    triggerClassName="h-8 rounded-full px-3 text-xs"
                    options={histKeys.map((k) => ({ value: k, label: k }))}
                  />
                )}
              </div>
              <div className="mt-4 h-64">
                {histCol && eda.distributions.histograms[histCol] ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.distributions.histograms[histCol]}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="bin_label"
                        tick={{ fontSize: 10, fill: "#94A3B8" }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0F172A",
                          border: "none",
                          borderRadius: "8px",
                          color: "#FFFFFF",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="count"
                        fill="#0f766e"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No numeric columns available for histogram.
                  </div>
                )}
              </div>
            </Card>

            {/* Missing Values Chart */}
            <Card className="p-5">
              <h2 className="text-base font-semibold text-white">
                Missing Values by Column (%)
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.missing_values}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.08)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="column"
                      tick={{ fontSize: 11, fill: "#94A3B8" }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0F172A",
                        border: "none",
                        borderRadius: "8px",
                        color: "#FFFFFF",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="missing_pct"
                      name="Missing %"
                      fill="#0369a1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Correlation Heatmap */}
          {corrData && corrData.columns.length >= 2 && (
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Correlation Matrix
                </h2>
                <SquashSegmentedToggle
                  ariaLabel="Correlation method"
                  layoutId="eda-corr-method-toggle"
                  value={corrMethod}
                  onChange={setCorrMethod}
                  options={[
                    { value: "pearson", label: "Pearson" },
                    { value: "spearman", label: "Spearman" },
                  ]}
                />
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className="p-2" />
                      {corrData.columns.map((c) => (
                        <th
                          key={c}
                          className="p-2 font-semibold text-white"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {corrData.columns.map((rowCol, rIdx) => (
                      <tr key={rowCol}>
                        <td className="p-2 font-semibold text-white">
                          {rowCol}
                        </td>
                        {corrData.matrix[rIdx]?.map((val, cIdx) => {
                          const num = val ?? 0;
                          const alpha = Math.min(0.85, Math.abs(num) * 0.75);
                          const bg =
                            num >= 0
                              ? `rgba(22, 94, 115, ${alpha})`
                              : `rgba(217, 78, 65, ${alpha})`;
                          return (
                            <td
                              key={cIdx}
                              style={{ backgroundColor: bg }}
                              className={`min-w-[68px] border border-white p-2 text-center font-mono tabular-nums ${
                                Math.abs(num) > 0.45
                                  ? "text-white font-semibold"
                                  : "text-white"
                              }`}
                            >
                              {val !== null ? val.toFixed(2) : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Categorical Analysis */}
          {eda.categorical_stats.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {eda.categorical_stats.map((cat) => (
                <Card key={cat.column} className="p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      {cat.column}
                    </h3>
                    <Badge variant="neutral">
                      {cat.unique_count} unique • {cat.missing_count} null
                    </Badge>
                  </div>
                  <div className="mt-3 space-y-2">
                    {cat.top_categories.slice(0, 5).map((item) => (
                      <div key={item.value} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="truncate font-medium text-slate-200">
                            {item.value}
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums">
                            {item.count} ({item.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.10]">
                          <div
                            className="h-full rounded-full bg-[#10B981]"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

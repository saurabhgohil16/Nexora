import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  GitBranch,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { Link } from "react-router-dom";

import { ScrollReveal } from "@/components/ui/ScrollReveal";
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

type DemoTab = "cleaning" | "chart" | "pipeline";
type ChartKind = "bar" | "area" | "line";
type ChartMetric = "revenue" | "quality";

const SAMPLE_ROWS_RAW = [
  { id: "TX-101", region: "North", revenue: "$4,200", status: "Valid" },
  { id: "TX-102", region: "South", revenue: "—", status: "Missing value" },
  { id: "TX-102", region: "South", revenue: "—", status: "Duplicate row" },
  { id: "TX-103", region: "West", revenue: "$6,850", status: "Valid" },
  { id: "TX-104", region: "East", revenue: "$3,940", status: "Valid" },
];

const SAMPLE_ROWS_CLEANED = [
  { id: "TX-101", region: "North", revenue: "$4,200", status: "Ready" },
  { id: "TX-102", region: "South", revenue: "$4,997", status: "Imputed (mean)" },
  { id: "TX-103", region: "West", revenue: "$6,850", status: "Ready" },
  { id: "TX-104", region: "East", revenue: "$3,940", status: "Ready" },
];

const SAMPLE_CHART_DATA = [
  { month: "Jan", revenue: 4200, quality: 78 },
  { month: "Feb", revenue: 5100, quality: 84 },
  { month: "Mar", revenue: 4850, quality: 89 },
  { month: "Apr", revenue: 6400, quality: 93 },
  { month: "May", revenue: 7150, quality: 96 },
  { month: "Jun", revenue: 7900, quality: 98 },
];

const SAMPLE_PIPELINE_NODES = [
  {
    id: "input",
    label: "1. Dataset Input",
    summary: "Loads sample_sales.csv (5 rows, 4 columns)",
    config: "Format: CSV · Validation: Required columns [id, region, revenue]",
  },
  {
    id: "missing",
    label: "2. Missing Value Handling",
    summary: "Fills null numerical values in revenue using column mean",
    config: "Column: revenue · Strategy: Mean imputation ($4,997)",
  },
  {
    id: "dedupe",
    label: "3. Duplicate Removal",
    summary: "Removes 1 duplicate record on key [id]",
    config: "Subset: [id] · Keep: first · Rows remaining: 4",
  },
  {
    id: "output",
    label: "4. Output Generation",
    summary: "Writes curated dataset version v2 ready for EDA & ML",
    config: "Output: Curated Dataset Version · Status: Ready",
  },
];

export function StudioShowcaseSection() {
  const [activeTab, setActiveTab] = useState<DemoTab>("cleaning");
  const [cleaned, setCleaned] = useState(false);
  const [chartKind, setChartKind] = useState<ChartKind>("bar");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("revenue");
  const [selectedNodeId, setSelectedNodeId] = useState("input");

  const selectedNode =
    SAMPLE_PIPELINE_NODES.find((n) => n.id === selectedNodeId) ||
    SAMPLE_PIPELINE_NODES[0];

  return (
    <section id="studio" className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal variant="heading" className="text-center">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Explore NEXORA Workflows Before Signing Up
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400">
            Preview how NEXORA handles data cleaning, interactive Recharts
            visualizations, and visual DAG pipelines using a clearly labeled
            demonstration dataset.
          </p>
        </ScrollReveal>

        {/* Tab Switcher with smooth sliding emerald indicator */}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {(
            [
              { id: "cleaning", label: "Data Cleaning & Quality", Icon: Sparkles },
              { id: "chart", label: "Interactive Charting", Icon: BarChart3 },
              { id: "pipeline", label: "Visual Pipeline DAG", Icon: GitBranch },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <motion.button
                key={id}
                type="button"
                data-motion-managed="true"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scaleX: 1.03, scaleY: 0.94 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                onClick={() => setActiveTab(id)}
                className={`relative inline-flex items-center gap-2 overflow-hidden rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? "text-[#032218]"
                    : "border border-white/10 bg-white/[0.045] text-slate-300 hover:border-emerald-400/35 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="studio-showcase-active-tab"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-0 rounded-full bg-[#10B981] shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_8px_22px_-6px_rgba(16,185,129,0.55)]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Demo Panel */}
        <ScrollReveal variant="card" delay={100}>
        <div
          key={activeTab}
          className="nexora-tab-enter mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-xl"
        >
          {activeTab === "cleaning" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Sample Dataset: <code className="text-emerald-400">sample_sales.csv</code>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {cleaned
                      ? "Cleaned state: 4 valid rows · 0 missing values · 0 duplicates · Sample Quality: 98/100"
                      : "Raw state: 5 rows · 2 missing values · 1 duplicate · Sample Quality: 74/100"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCleaned(false)}
                    className={`sq-btn rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      !cleaned
                        ? "bg-white/[0.14] text-white ring-1 ring-white/20"
                        : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    Raw Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setCleaned(true)}
                    className={`sq-btn rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      cleaned
                        ? "bg-[#10B981] text-[#032218] shadow-[0_6px_18px_-6px_rgba(16,185,129,0.55)] hover:bg-[#34D399]"
                        : "border border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:border-emerald-300/60 hover:bg-emerald-500/25 hover:text-white"
                    }`}
                  >
                    Apply Sample Cleaning
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="py-2 pr-4 font-semibold">Record ID</th>
                      <th className="py-2 pr-4 font-semibold">Region</th>
                      <th className="py-2 pr-4 font-semibold">Revenue</th>
                      <th className="py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {(cleaned ? SAMPLE_ROWS_CLEANED : SAMPLE_ROWS_RAW).map(
                      (row, idx) => (
                        <tr key={`${row.id}-${idx}`}>
                          <td className="py-2.5 pr-4 font-mono text-white">
                            {row.id}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-300">
                            {row.region}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-slate-200">
                            {row.revenue}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                row.status === "Valid" || row.status === "Ready"
                                  ? "bg-emerald-500/15 text-emerald-200"
                                  : row.status === "Imputed (mean)"
                                    ? "bg-sky-500/15 text-sky-200"
                                    : "bg-amber-500/15 text-amber-200"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "chart" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Sample Visualization Studio Preview
                  </h3>
                  <p className="text-xs text-slate-400">
                    Switch chart types and metrics on demonstration time-series
                    data.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <GlassSelect
                    ariaLabel="Select sample metric"
                    value={chartMetric}
                    onChange={(val) => setChartMetric(val as ChartMetric)}
                    className="w-44"
                    triggerClassName="h-8 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "revenue", label: "Sample Revenue ($)" },
                      { value: "quality", label: "Sample Quality Score" },
                    ]}
                  />
                  {(["bar", "area", "line"] as const).map((kind) => (
                    <motion.button
                      key={kind}
                      type="button"
                      data-motion-managed="true"
                      whileHover={{ y: -1, scale: 1.03 }}
                      whileTap={{ scaleX: 1.04, scaleY: 0.93 }}
                      transition={{ type: "spring", stiffness: 420, damping: 24 }}
                      onClick={() => setChartKind(kind)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                        chartKind === kind
                          ? "bg-[#10B981] text-[#032218] shadow-[0_6px_18px_-6px_rgba(16,185,129,0.5)]"
                          : "border border-white/10 bg-white/[0.055] text-slate-300 hover:border-emerald-400/35 hover:bg-white/[0.09] hover:text-white"
                      }`}
                    >
                      {kind}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartKind === "bar" ? (
                    <BarChart data={SAMPLE_CHART_DATA}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: "#94A3B8" }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                      <Tooltip />
                      <Bar
                        dataKey={chartMetric}
                        fill="#10B981"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  ) : chartKind === "area" ? (
                    <AreaChart data={SAMPLE_CHART_DATA}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: "#94A3B8" }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey={chartMetric}
                        stroke="#10B981"
                        fill="rgba(16, 185, 129, 0.22)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  ) : (
                    <LineChart data={SAMPLE_CHART_DATA}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: "#94A3B8" }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey={chartMetric}
                        stroke="#0369a1"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: "#10B981" }}
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {activeTab === "pipeline" && (
            <div className="space-y-5">
              <div className="border-b border-white/10 pb-4">
                <h3 className="text-sm font-semibold text-white">
                  Sample 4-Node Visual Pipeline Flow
                </h3>
                <p className="text-xs text-slate-400">
                  Select a node below to inspect how NEXORA validates and
                  executes DAG operations sequentially.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                {SAMPLE_PIPELINE_NODES.map((node) => {
                  const active = node.id === selectedNode.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? "border-emerald-500/60 bg-emerald-500/15 text-white"
                          : "border-white/10 bg-white/[0.055] text-slate-300 hover:border-white/15"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {node.label}
                        </span>
                        {active && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.055] p-4">
                <div className="text-xs font-semibold text-emerald-400">
                  {selectedNode.label}
                </div>
                <p className="mt-1 text-sm text-white">{selectedNode.summary}</p>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  {selectedNode.config}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-400">
            <span>
              Want to run these engines on your own CSV or Excel datasets?
            </span>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:underline"
            >
              Create a Free Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

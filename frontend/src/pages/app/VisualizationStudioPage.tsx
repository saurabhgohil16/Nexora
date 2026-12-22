import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import {
  Download,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import { edaVisualizationService } from "@/services/edaVisualizationService";
import type {
  AggregationType,
  ChartType,
  SavedVisualization,
} from "@/types/visualization";

const NEXORA_COLORS = [
  "#10B981",
  "#38BDF8",
  "#22C3E6",
  "#108A58",
  "#8B5CF6",
  "#F59E0B",
];

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "rgba(12, 18, 23, 0.96)",
  border: "1px solid rgba(255, 255, 255, 0.14)",
  borderRadius: "14px",
  color: "#F8FAFC",
  boxShadow: "0 16px 36px -8px rgba(0, 0, 0, 0.55)",
  padding: "10px 14px",
  maxWidth: "320px",
  whiteSpace: "normal" as const,
  wordBreak: "break-word" as const,
  fontSize: "12.5px",
  lineHeight: 1.4,
};

function renderActivePieShape(props: unknown) {
  const {
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
  } = props as {
    cx: number;
    cy: number;
    innerRadius: number;
    outerRadius: number;
    startAngle: number;
    endAngle: number;
    fill: string;
  };

  return (
    <g style={{ outline: "none" }}>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 14}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth={1.5}
        style={{
          filter: "drop-shadow(0 8px 18px rgba(0, 0, 0, 0.45))",
          transition: "all 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          outline: "none",
        }}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 18}
        outerRadius={outerRadius + 22}
        fill={fill}
        fillOpacity={0.35}
        style={{ outline: "none" }}
      />
    </g>
  );
}

export function VisualizationStudioPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [editingId, setEditingId] = useState<string | null>(null);
  const [datasetId, setDatasetId] = useState("");
  const [title, setTitle] = useState("");
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [xAxis, setXAxis] = useState("");
  const [yAxis, setYAxis] = useState("");
  const [aggregation, setAggregation] = useState<AggregationType>("count");
  const [xLabel, setXLabel] = useState("");
  const [yLabel, setYLabel] = useState("");
  const [color, setColor] = useState("#10B981");
  const [filterCol, setFilterCol] = useState("");
  const [filterOp, setFilterOp] = useState("not_null");
  const [filterVal, setFilterVal] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activePieIndex, setActivePieIndex] = useState<number | undefined>(
    undefined
  );
  const chartContainerRef = useRef<HTMLDivElement | null>(null);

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

  const { data: detail } = useQuery({
    queryKey: ["dataset-detail", activeWorkspace?.id, datasetId],
    queryFn: () => datasetService.detail(activeWorkspace!.id, datasetId),
    enabled: Boolean(activeWorkspace?.id && datasetId),
  });

  const columns = detail?.schema_json || [];

  useEffect(() => {
    if (columns.length > 0 && !xAxis) {
      setXAxis(columns[0].name);
      const numCol = columns.find((c) => c.semantic_type === "numeric");
      if (numCol) setYAxis(numCol.name);
    }
  }, [columns, xAxis]);

  const { data: savedList = [] } = useQuery({
    queryKey: ["visualizations", activeWorkspace?.id],
    queryFn: () => edaVisualizationService.list(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  const currentConfig = {
    x_axis: xAxis || undefined,
    y_axis: yAxis || undefined,
    aggregation,
    x_label: xLabel || undefined,
    y_label: yLabel || undefined,
    color,
    filters: filterCol
      ? [{ column: filterCol, operator: filterOp, value: filterVal }]
      : [],
  };

  const {
    data: chartRes,
    isLoading: chartLoading,
    error: chartError,
  } = useQuery({
    queryKey: [
      "viz-preview",
      activeWorkspace?.id,
      datasetId,
      chartType,
      currentConfig,
    ],
    queryFn: () =>
      edaVisualizationService.previewChart(
        activeWorkspace!.id,
        datasetId,
        chartType,
        currentConfig
      ),
    enabled: Boolean(activeWorkspace?.id && datasetId && (chartType === "heatmap" || xAxis)),
    retry: false,
  });

  const handleSave = async () => {
    if (!activeWorkspace || !datasetId) return;
    setSaveError(null);
    try {
      if (editingId) {
        await edaVisualizationService.update(activeWorkspace.id, editingId, {
          title,
          chart_type: chartType,
          config: currentConfig,
        });
      } else {
        const created = await edaVisualizationService.create(
          activeWorkspace.id,
          {
            dataset_id: datasetId,
            title,
            chart_type: chartType,
            config: currentConfig,
          }
        );
        setEditingId(created.id);
      }
      await queryClient.invalidateQueries({
        queryKey: ["visualizations", activeWorkspace.id],
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Could not save visualization";
      setSaveError(msg);
    }
  };

  const loadSaved = (viz: SavedVisualization) => {
    setEditingId(viz.id);
    setDatasetId(viz.dataset_id);
    setTitle(viz.title);
    setChartType(viz.chart_type);
    setXAxis(viz.config.x_axis || "");
    setYAxis(viz.config.y_axis || "");
    setAggregation(viz.config.aggregation || "count");
    setXLabel(viz.config.x_label || "");
    setYLabel(viz.config.y_label || "");
    setColor(viz.config.color || "#10B981");
  };

  const handleDelete = async (id: string) => {
    if (!activeWorkspace) return;
    await edaVisualizationService.remove(activeWorkspace.id, id);
    if (editingId === id) setEditingId(null);
    await queryClient.invalidateQueries({
      queryKey: ["visualizations", activeWorkspace.id],
    });
  };

  const handleExportJson = () => {
    if (!chartRes) return;
    const blob = new Blob(
      [JSON.stringify({ title, chartType, data: chartRes }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const svg = chartContainerRef.current?.querySelector("svg");
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = svg.clientWidth || 800;
      canvas.height = svg.clientHeight || 400;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `${title.toLowerCase().replace(/\s+/g, "_")}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const apiErrorMsg =
    (chartError as { response?: { data?: { detail?: string } } })?.response
      ?.data?.detail || null;

  return (
    <div className="space-y-6">
      <div data-tour="viz-header" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-white">
              Visualization Studio
            </h1>
            <ContextualHelp
              title="Visualization Studio"
              purpose="Configure and save Bar, Line, Area, Pie, Scatter, Histogram, and Correlation Heatmap charts backed by real dataset aggregations."
              whenToUse="Use when you want custom, saved charts for dashboards or executive reports."
              academySlug="visualization-guide"
            />
          </div>
          <p className="text-sm text-slate-400">
            Build, customize, save, and export interactive charts from workspace
            datasets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => {
              setEditingId(null);
              setTitle("New Chart");
            }}
          >
            <Plus className="h-4 w-4" />
            New Chart
          </Button>
          <Button
            variant="outline"
            disabled={!chartRes}
            onClick={handleExportJson}
          >
            <Download className="h-4 w-4" />
            Export JSON
          </Button>
          <Button
            variant="outline"
            disabled={!chartRes || chartType === "heatmap"}
            onClick={handleExportPng}
          >
            <Download className="h-4 w-4" />
            Export PNG
          </Button>
          {canEdit && (
            <Button variant="primary" onClick={handleSave}>
              <Save className="h-4 w-4" />
              {editingId ? "Update Saved" : "Save Chart"}
            </Button>
          )}
        </div>
      </div>

      {saveError && (
        <div className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Configuration Panel */}
        <Card className="space-y-4 p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-white">
            Chart Configuration
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-200">
              Chart Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled Chart"
              className="mt-1 h-9 w-full rounded-[10px] border border-white/15 px-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200">
              Dataset
            </label>
            <GlassSelect
              ariaLabel="Dataset"
              value={datasetId}
              onChange={(val) => {
                setDatasetId(val);
                setXAxis("");
                setYAxis("");
              }}
              placeholder="No datasets"
              options={readyDatasets.map((ds) => ({
                value: ds.id,
                label: ds.name,
              }))}
              className="mt-1"
              triggerClassName="h-9"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200">
              Chart Type
            </label>
            <GlassSelect
              ariaLabel="Chart Type"
              value={chartType}
              onChange={(val) => setChartType(val as ChartType)}
              className="mt-1"
              triggerClassName="h-9"
              options={[
                { value: "bar", label: "Bar Chart" },
                { value: "line", label: "Line Chart" },
                { value: "area", label: "Area Chart" },
                { value: "pie", label: "Pie Chart" },
                { value: "scatter", label: "Scatter Plot" },
                { value: "histogram", label: "Histogram" },
                { value: "heatmap", label: "Correlation Heatmap" },
              ]}
            />
          </div>

          {chartType !== "heatmap" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-200">
                    X-Axis
                  </label>
                  <GlassSelect
                    ariaLabel="X-Axis"
                    value={xAxis}
                    onChange={setXAxis}
                    className="mt-1"
                    triggerClassName="h-9 px-2.5 text-xs"
                    options={columns.map((c) => ({
                      value: c.name,
                      label: c.name,
                    }))}
                  />
                </div>

                {chartType !== "histogram" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-200">
                      Y-Axis
                    </label>
                    <GlassSelect
                      ariaLabel="Y-Axis"
                      value={yAxis}
                      onChange={setYAxis}
                      className="mt-1"
                      triggerClassName="h-9 px-2.5 text-xs"
                      options={[
                        { value: "", label: "None (Count)" },
                        ...columns.map((c) => ({
                          value: c.name,
                          label: c.name,
                        })),
                      ]}
                    />
                  </div>
                )}
              </div>

              {!["scatter", "histogram"].includes(chartType) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-200">
                    Aggregation
                  </label>
                  <GlassSelect
                    ariaLabel="Aggregation"
                    value={aggregation}
                    onChange={(val) => setAggregation(val as AggregationType)}
                    className="mt-1"
                    triggerClassName="h-9"
                    options={[
                      { value: "count", label: "Count" },
                      { value: "sum", label: "Sum" },
                      { value: "avg", label: "Average" },
                      { value: "min", label: "Minimum" },
                      { value: "max", label: "Maximum" },
                    ]}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={xLabel}
                  onChange={(e) => setXLabel(e.target.value)}
                  placeholder="X-Axis Label"
                  className="h-9 rounded-[10px] border border-white/15 px-3 text-xs"
                />
                <input
                  type="text"
                  value={yLabel}
                  onChange={(e) => setYLabel(e.target.value)}
                  placeholder="Y-Axis Label"
                  className="h-9 rounded-[10px] border border-white/15 px-3 text-xs"
                />
              </div>
            </>
          )}

          {/* Color Palette */}
          <div>
            <label className="block text-xs font-semibold text-slate-200">
              Series Color
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              {NEXORA_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`h-6 w-6 rounded-full border-2 ${
                    color === hex ? "border-white" : "border-transparent"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Optional Filter */}
          <div className="border-t border-white/10 pt-3">
            <label className="block text-xs font-semibold text-slate-200">
              Optional Filter
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <GlassSelect
                ariaLabel="Filter column"
                value={filterCol}
                onChange={setFilterCol}
                triggerClassName="h-8 rounded-lg px-2 text-xs"
                options={[
                  { value: "", label: "No Filter" },
                  ...columns.map((c) => ({
                    value: c.name,
                    label: c.name,
                  })),
                ]}
              />
              <GlassSelect
                ariaLabel="Filter operator"
                value={filterOp}
                onChange={setFilterOp}
                triggerClassName="h-8 rounded-lg px-2 text-xs"
                options={[
                  { value: "not_null", label: "Not Null" },
                  { value: "eq", label: "=" },
                  { value: "gt", label: ">" },
                  { value: "lt", label: "<" },
                  { value: "contains", label: "Contains" },
                ]}
              />
              <input
                type="text"
                value={filterVal}
                onChange={(e) => setFilterVal(e.target.value)}
                placeholder="Value"
                className="h-8 rounded-lg border border-white/15 px-2 text-xs"
              />
            </div>
          </div>
        </Card>

        {/* Live Chart Canvas */}
        <Card className="flex flex-col p-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">{title}</h2>
              <p className="text-xs text-slate-400">
                {xLabel || xAxis || "Correlation"} •{" "}
                {chartRes?.meta.total_points ?? 0} data points
              </p>
            </div>
            <Badge variant="info" className="uppercase">
              {chartType}
            </Badge>
          </div>

          <div ref={chartContainerRef} className="mt-6 h-[380px] w-full">
            {chartLoading ? (
              <div className="flex h-full items-center justify-center">
                <GlobalLoader
                  mode="section"
                  message="Rendering chart from dataset..."
                />
              </div>
            ) : apiErrorMsg ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-rose-500/15/60 p-6 text-center text-sm font-medium text-rose-200">
                {apiErrorMsg}
              </div>
            ) : !chartRes ||
              (chartType !== "heatmap" && chartRes.data.length === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No data points match the current configuration.
              </div>
            ) : chartType === "heatmap" && chartRes.heatmap ? (
              <div className="h-full overflow-auto">
                <table className="border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className="p-2" />
                      {chartRes.heatmap.columns.map((c) => (
                        <th key={c} className="p-2 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {chartRes.heatmap.columns.map((rc, ri) => (
                      <tr key={rc}>
                        <td className="p-2 font-semibold">{rc}</td>
                        {chartRes.heatmap!.matrix[ri]?.map((v, ci) => (
                          <td
                            key={ci}
                            style={{
                              backgroundColor: `rgba(22, 94, 115, ${Math.min(
                                0.85,
                                Math.abs(v ?? 0) * 0.75
                              )})`,
                            }}
                            className="min-w-[64px] border border-white p-2 text-center font-mono"
                          >
                            {v !== null ? v.toFixed(2) : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : chartType === "bar" || chartType === "histogram" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRes.data}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.08)"
                    vertical={false}
                  />
                  <XAxis dataKey="x" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      border: "none",
                      borderRadius: "8px",
                      color: "#FFFFFF",
                    }}
                  />
                  <Bar dataKey="y" fill={color} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : chartType === "line" ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRes.data}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.08)"
                    vertical={false}
                  />
                  <XAxis dataKey="x" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={DARK_TOOLTIP_STYLE}
                    itemStyle={{ color: "#34D399", fontWeight: 600 }}
                    labelStyle={{ color: "#F8FAFC", fontWeight: 600, marginBottom: "2px" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="y"
                    stroke={color}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : chartType === "area" ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRes.data}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.08)"
                    vertical={false}
                  />
                  <XAxis dataKey="x" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={DARK_TOOLTIP_STYLE}
                    itemStyle={{ color: "#34D399", fontWeight: 600 }}
                    labelStyle={{ color: "#F8FAFC", fontWeight: 600, marginBottom: "2px" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="y"
                    stroke={color}
                    fill={color}
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : chartType === "pie" ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart style={{ outline: "none" }}>
                  <Tooltip
                    contentStyle={DARK_TOOLTIP_STYLE}
                    itemStyle={{ color: "#F8FAFC", fontWeight: 600 }}
                    labelStyle={{ color: "#34D399", fontWeight: 600 }}
                    formatter={(value: number | string, name: string) => [
                      value,
                      name,
                    ]}
                  />
                  <Pie
                    data={chartRes.data}
                    dataKey="y"
                    nameKey="x"
                    cx="50%"
                    cy="50%"
                    outerRadius={128}
                    activeIndex={activePieIndex}
                    activeShape={renderActivePieShape}
                    onMouseEnter={(_, index) => setActivePieIndex(index)}
                    onMouseLeave={() => setActivePieIndex(undefined)}
                    style={{ outline: "none", cursor: "pointer" }}
                    label
                  >
                    {chartRes.data.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={NEXORA_COLORS[idx % NEXORA_COLORS.length]}
                        stroke="rgba(12, 18, 23, 0.65)"
                        strokeWidth={1.5}
                        style={{ outline: "none" }}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name={xLabel || xAxis}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name={yLabel || yAxis}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                  <Scatter data={chartRes.data} fill={color} />
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Saved Visualizations */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-white">
          Saved Visualizations ({savedList.length})
        </h2>
        {savedList.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            Save a chart above to persist its configuration in PostgreSQL.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedList.map((viz) => (
              <div
                key={viz.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.055] p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {viz.title}
                  </p>
                  <p className="text-xs uppercase text-slate-400">
                    {viz.chart_type} • {viz.config.aggregation}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Edit"
                    onClick={() => loadSaved(viz)}
                    className="rounded-lg p-1.5 text-slate-300 hover:bg-white/[0.08] hover:text-[#0f766e]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => handleDelete(viz.id)}
                      className="rounded-lg p-1.5 text-rose-200 hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

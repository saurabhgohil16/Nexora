import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ContextualHelp } from "@/components/onboarding/ContextualHelp";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  CheckCircle2,
  Database,
  FileOutput,
  Filter,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { useWorkspace } from "@/context/WorkspaceContext";
import { datasetService } from "@/services/datasetService";
import { pipelineService } from "@/services/pipelineService";
import type {
  PipelineExecution,
  PipelineNodeData,
  PipelineNodeType,
} from "@/types/pipeline";

const NODE_LIBRARY: {
  nodeType: PipelineNodeType;
  label: string;
  icon: typeof Database;
  defaultConfig: Record<string, unknown>;
}[] = [
  {
    nodeType: "dataset_input",
    label: "Dataset Input",
    icon: Database,
    defaultConfig: { dataset_id: "" },
  },
  {
    nodeType: "data_validation",
    label: "Data Validation",
    icon: ShieldCheck,
    defaultConfig: { required_columns: [], allow_nulls: true, fail_on_error: true },
  },
  {
    nodeType: "missing_values",
    label: "Missing Values",
    icon: Sparkles,
    defaultConfig: { column: "", strategy: "median" },
  },
  {
    nodeType: "duplicate_removal",
    label: "Duplicate Removal",
    icon: Layers,
    defaultConfig: { subset: [], keep: "first" },
  },
  {
    nodeType: "column_transform",
    label: "Column Transform",
    icon: Wand2,
    defaultConfig: { action: "rename", column: "", new_name: "" },
  },
  {
    nodeType: "row_filtering",
    label: "Row Filtering",
    icon: Filter,
    defaultConfig: { column: "", operator: "not_null", value: "" },
  },
  {
    nodeType: "aggregation",
    label: "Aggregation",
    icon: Layers,
    defaultConfig: { group_by: [], target_column: "", agg_func: "sum" },
  },
  {
    nodeType: "output_generation",
    label: "Output Generation",
    icon: FileOutput,
    defaultConfig: { output_name: "Pipeline Output", output_format: "csv" },
  },
];

function PipelineNodeCard({ data, selected }: NodeProps<Node<PipelineNodeData>>) {
  const statusRing =
    data.execStatus === "completed"
      ? "border-[#108A58] ring-2 ring-[#D1FAE5]"
      : data.execStatus === "failed"
        ? "border-[#B91C1C] ring-2 ring-[#FEE2E2]"
        : selected
          ? "border-emerald-400 ring-2 ring-emerald-500/25"
          : "border-white/15";

  return (
    <div
      className={`min-w-[185px] rounded-xl border bg-white/[0.04] px-3.5 py-2.5 shadow-sm ${statusRing}`}
    >
      {data.nodeType !== "dataset_input" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-2.5 !w-2.5 !bg-emerald-400"
        />
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-white">
          {data.label}
        </span>
        {data.execStatus && (
          <Badge
            variant={
              data.execStatus === "completed"
                ? "success"
                : data.execStatus === "failed"
                  ? "danger"
                  : "info"
            }
          >
            {data.execStatus}
          </Badge>
        )}
      </div>
      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
        {data.nodeType}
      </p>
      {data.nodeType !== "output_generation" && (
        <Handle
          type="source"
          position={Position.Right}
          className="!h-2.5 !w-2.5 !bg-[#10B981]"
        />
      )}
    </div>
  );
}

const nodeTypes = { pipelineNode: PipelineNodeCard };

interface PipelineDraft {
  workflowId: string | null;
  workflowName: string;
  nodes: Node<PipelineNodeData>[];
  edges: Edge[];
  updatedAt: number;
}

function getDraftKey(workspaceId: string) {
  return `nexora_pipeline_draft_${workspaceId}`;
}

function readDraft(workspaceId: string): PipelineDraft | null {
  try {
    const raw = localStorage.getItem(getDraftKey(workspaceId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PipelineDraft;
    if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeDraft(workspaceId: string, draft: PipelineDraft) {
  try {
    localStorage.setItem(getDraftKey(workspaceId), JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

function clearDraft(workspaceId: string) {
  try {
    localStorage.removeItem(getDraftKey(workspaceId));
  } catch {
    // ignore
  }
}

function extractApiError(err: unknown, fallback: string): string {
  const detail = (
    err as { response?: { data?: { detail?: unknown } } }
  )?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const msg = (item as { msg?: string }).msg;
          const loc = (item as { loc?: (string | number)[] }).loc;
          if (msg) {
            const field = Array.isArray(loc)
              ? loc.filter((p) => p !== "body").join(".")
              : "";
            return field ? `${field}: ${msg}` : msg;
          }
        }
        return null;
      })
      .filter((m): m is string => Boolean(m));
    if (messages.length > 0) return messages.join(" • ");
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function PipelineBuilderPage() {
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const canEdit =
    activeWorkspace?.role === "owner" ||
    activeWorkspace?.role === "admin" ||
    activeWorkspace?.role === "editor";

  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [workflowName, setWorkflowName] = useState("");
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<PipelineNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const [activeExecution, setActiveExecution] =
    useState<PipelineExecution | null>(null);
  const [bottomTab, setBottomTab] = useState<"history" | "logs">("history");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const hydratedWorkspaceRef = useRef<string | null>(null);

  const { data: workflows = [] } = useQuery({
    queryKey: ["pipelines", activeWorkspace?.id],
    queryFn: () => pipelineService.list(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
  });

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

  const { data: executions = [] } = useQuery({
    queryKey: ["pipeline-executions", activeWorkspace?.id, workflowId],
    queryFn: () =>
      pipelineService.listExecutions(activeWorkspace!.id, workflowId!),
    enabled: Boolean(activeWorkspace?.id && workflowId),
    refetchInterval:
      activeExecution?.status === "pending" ||
      activeExecution?.status === "running"
        ? 2500
        : false,
  });

  // Restore local draft first (so tab switching never loses work), otherwise load first saved workflow.
  useEffect(() => {
    const wsId = activeWorkspace?.id;
    if (!wsId) return;
    if (hydratedWorkspaceRef.current === wsId) return;

    const draft = readDraft(wsId);
    if (
      draft &&
      (draft.nodes.length > 0 ||
        draft.edges.length > 0 ||
        draft.workflowName.trim().length > 0 ||
        draft.workflowId)
    ) {
      hydratedWorkspaceRef.current = wsId;
      setWorkflowId(draft.workflowId);
      setWorkflowName(draft.workflowName);
      setNodes(draft.nodes);
      setEdges(draft.edges);
      return;
    }

    if (workflows.length > 0) {
      hydratedWorkspaceRef.current = wsId;
      const first = workflows[0];
      setWorkflowId(first.id);
      setWorkflowName(first.name);
      setNodes(
        first.nodes.map((n) => ({
          id: n.id,
          type: "pipelineNode",
          position: n.position,
          data: n.data,
        }))
      );
      setEdges(first.edges);
    }
  }, [activeWorkspace?.id, workflows, setNodes, setEdges]);

  // Autosave draft whenever workflow state changes (survives tab switches & refreshes).
  useEffect(() => {
    const wsId = activeWorkspace?.id;
    if (!wsId) return;
    const hasContent =
      nodes.length > 0 ||
      edges.length > 0 ||
      workflowName.trim().length > 0 ||
      Boolean(workflowId);
    if (!hasContent) return;

    // Mark hydrated as soon as user starts interacting with a fresh canvas
    hydratedWorkspaceRef.current = wsId;

    const timer = window.setTimeout(() => {
      writeDraft(wsId, {
        workflowId,
        workflowName,
        nodes,
        edges,
        updatedAt: Date.now(),
      });
      setAutosaveStatus("Draft autosaved");
    }, 250);

    return () => window.clearTimeout(timer);
  }, [activeWorkspace?.id, workflowId, workflowName, nodes, edges]);

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const addNode = (item: (typeof NODE_LIBRARY)[number]) => {
    const id = `${item.nodeType}_${Date.now().toString().slice(-4)}`;
    const newNode: Node<PipelineNodeData> = {
      id,
      type: "pipelineNode",
      position: { x: 80 + nodes.length * 45, y: 100 + (nodes.length % 3) * 70 },
      data: {
        nodeType: item.nodeType,
        label: item.label,
        config: { ...item.defaultConfig },
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const updateSelectedConfig = (patch: Record<string, unknown>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedNodeId
          ? {
              ...n,
              data: {
                ...n.data,
                config: { ...n.data.config, ...patch },
              },
            }
          : n
      )
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) =>
      eds.filter(
        (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
      )
    );
    setSelectedNodeId(null);
  };

  const serializeGraph = () => ({
    name: workflowName.trim() || "Untitled Data Pipeline",
    nodes: nodes.map((n) => ({
      id: n.id,
      type: "pipelineNode",
      position: n.position,
      data: n.data,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    })),
  });

  const handleSave = async (): Promise<string | null> => {
    if (!activeWorkspace) return null;
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const payload = serializeGraph();
      let savedId = workflowId;
      if (workflowId) {
        await pipelineService.update(activeWorkspace.id, workflowId, payload);
      } else {
        const created = await pipelineService.create(
          activeWorkspace.id,
          payload
        );
        savedId = created.id;
        setWorkflowId(created.id);
      }
      if (!workflowName.trim()) {
        setWorkflowName(payload.name);
      }
      writeDraft(activeWorkspace.id, {
        workflowId: savedId,
        workflowName: payload.name,
        nodes,
        edges,
        updatedAt: Date.now(),
      });
      await queryClient.invalidateQueries({
        queryKey: ["pipelines", activeWorkspace.id],
      });
      setStatusMessage("Workflow saved.");
      return savedId;
    } catch (err: unknown) {
      setErrorMessage(extractApiError(err, "Failed to save workflow"));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const applyExecutionStatusToNodes = (exe: PipelineExecution) => {
    const statuses = exe.node_statuses || {};
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: {
          ...n.data,
          execStatus: statuses[n.id]?.status,
        },
      }))
    );
  };

  const handleExecute = async () => {
    if (!activeWorkspace) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setExecuting(true);
    try {
      const id = await handleSave();
      if (!id) return;
      const exe = await pipelineService.execute(activeWorkspace.id, id);
      setActiveExecution(exe);
      applyExecutionStatusToNodes(exe);
      setBottomTab("logs");
      await queryClient.invalidateQueries({
        queryKey: ["pipeline-executions", activeWorkspace.id, id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["datasets", activeWorkspace.id],
      });
    } catch (err: unknown) {
      setErrorMessage(
        extractApiError(err, "Pipeline validation or execution failed")
      );
    } finally {
      setExecuting(false);
    }
  };

  const handleRetry = async (executionId: string) => {
    if (!activeWorkspace) return;
    setExecuting(true);
    try {
      const exe = await pipelineService.retryExecution(
        activeWorkspace.id,
        executionId
      );
      setActiveExecution(exe);
      applyExecutionStatusToNodes(exe);
      setBottomTab("logs");
      await queryClient.invalidateQueries({
        queryKey: ["pipeline-executions", activeWorkspace.id, workflowId],
      });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div data-tour="pipelines-header" className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <ContextualHelp
            title="Visual Data Pipeline Builder"
            purpose="Chain 8 validated node types (Input, Validation, Missing Values, Deduplication, Transform, Filter, Aggregate, Output) into a DAG workflow."
            whenToUse="Use to automate repeatable multi-step data preparation with background Celery execution and node-level logs."
            academySlug="pipeline-builder-guide"
          />
          <input
            type="text"
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            placeholder="Untitled Data Pipeline"
            className="h-10 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
          />
          <GlassSelect
            ariaLabel="Saved workflow"
            value={workflowId || ""}
            onChange={(val) => {
              const wf = workflows.find((w) => w.id === val);
              if (wf) {
                setWorkflowId(wf.id);
                setWorkflowName(wf.name);
                setNodes(
                  wf.nodes.map((n) => ({
                    id: n.id,
                    type: "pipelineNode",
                    position: n.position,
                    data: n.data,
                  }))
                );
                setEdges(wf.edges);
                setSelectedNodeId(null);
              }
            }}
            placeholder="Select Saved Workflow..."
            className="w-56"
            triggerClassName="rounded-full px-3.5 text-xs font-medium text-slate-200"
            options={[
              { value: "", label: "Select Saved Workflow..." },
              ...workflows.map((w) => ({ value: w.id, label: w.name })),
            ]}
          />
          <Button
            variant="outline"
            onClick={() => {
              if (activeWorkspace?.id) clearDraft(activeWorkspace.id);
              setWorkflowId(null);
              setWorkflowName("");
              setNodes([]);
              setEdges([]);
              setSelectedNodeId(null);
              setActiveExecution(null);
              setAutosaveStatus(null);
              setErrorMessage(null);
              setStatusMessage(null);
            }}
          >
            <Plus className="h-4 w-4" />
            New
          </Button>
          {autosaveStatus && (
            <span className="font-mono text-[11px] text-emerald-300/80">
              {autosaveStatus}
            </span>
          )}
        </div>

        {canEdit && (
          <div className="flex items-center gap-2.5">
            <Button variant="outline" disabled={saving} onClick={handleSave}>
              {saving ? (
                <GlobalLoader mode="inline" size="sm" message="Saving..." />
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Workflow
                </>
              )}
            </Button>
            <Button
              variant="primary"
              disabled={executing}
              onClick={handleExecute}
            >
              {executing ? (
                <GlobalLoader
                  mode="inline"
                  size="sm"
                  tone="inverse"
                  message="Executing..."
                />
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Execute Pipeline
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/15 px-4 py-2 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
          {errorMessage}
        </div>
      )}

      {/* Main 3-Pane Editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Node Library */}
        <Card className="space-y-2 p-4 lg:col-span-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Node Library
          </h2>
          <div className="space-y-1.5 pt-1">
            {NODE_LIBRARY.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.nodeType}
                  type="button"
                  onClick={() => addNode(item)}
                  className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.055] px-2.5 py-2 text-left text-xs font-medium text-white transition-colors hover:border-[#1B8EC2] hover:bg-white/[0.08]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* React Flow Canvas */}
        <Card className="h-[440px] overflow-hidden p-0 lg:col-span-7">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            fitView
          >
            <Background gap={16} color="rgba(255,255,255,0.08)" />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </Card>

        {/* Configuration Panel */}
        <Card className="space-y-4 p-4 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Node Config
            </h2>
            {selectedNode && (
              <button
                type="button"
                onClick={deleteSelectedNode}
                className="rounded-lg p-1 text-rose-200 hover:bg-[#FEE2E2]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {!selectedNode ? (
            <p className="text-xs text-slate-400">
              Click a node on the canvas to configure its parameters.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg bg-white/[0.055] px-3 py-2 font-mono text-[11px] text-slate-300">
                {selectedNode.data.nodeType} • {selectedNode.id}
              </div>

              {selectedNode.data.nodeType === "dataset_input" && (
                <div>
                  <label className="block font-semibold text-slate-200">
                    Input Dataset
                  </label>
                  <GlassSelect
                    ariaLabel="Input dataset"
                    value={String(selectedNode.data.config.dataset_id || "")}
                    onChange={(val) =>
                      updateSelectedConfig({ dataset_id: val })
                    }
                    placeholder="Select dataset..."
                    className="mt-1"
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "", label: "Select dataset..." },
                      ...readyDatasets.map((ds) => ({
                        value: ds.id,
                        label: ds.name,
                      })),
                    ]}
                  />
                </div>
              )}

              {selectedNode.data.nodeType === "data_validation" && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-200">
                      Required Columns (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(
                        (selectedNode.data.config.required_columns as string[]) ||
                        []
                      ).join(", ")}
                      onChange={(e) =>
                        updateSelectedConfig({
                          required_columns: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-white/15 px-2.5"
                    />
                  </div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.data.config.allow_nulls)}
                      onChange={(e) =>
                        updateSelectedConfig({ allow_nulls: e.target.checked })
                      }
                    />
                    Allow nulls in required columns
                  </label>
                </>
              )}

              {selectedNode.data.nodeType === "missing_values" && (
                <>
                  <input
                    type="text"
                    placeholder="Column name"
                    value={String(selectedNode.data.config.column || "")}
                    onChange={(e) =>
                      updateSelectedConfig({ column: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  <GlassSelect
                    ariaLabel="Missing value strategy"
                    value={String(selectedNode.data.config.strategy || "median")}
                    onChange={(val) => updateSelectedConfig({ strategy: val })}
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "median", label: "Median" },
                      { value: "mean", label: "Mean" },
                      { value: "mode", label: "Mode" },
                      { value: "zero", label: "Zero" },
                      { value: "drop_rows", label: "Drop Null Rows" },
                    ]}
                  />
                </>
              )}

              {selectedNode.data.nodeType === "duplicate_removal" && (
                <GlassSelect
                  ariaLabel="Duplicate keep policy"
                  value={String(selectedNode.data.config.keep || "first")}
                  onChange={(val) => updateSelectedConfig({ keep: val })}
                  triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                  options={[
                    { value: "first", label: "Keep First" },
                    { value: "last", label: "Keep Last" },
                    { value: "none", label: "Drop All Duplicates" },
                  ]}
                />
              )}

              {selectedNode.data.nodeType === "column_transform" && (
                <>
                  <GlassSelect
                    ariaLabel="Transform action"
                    value={String(selectedNode.data.config.action || "rename")}
                    onChange={(val) => updateSelectedConfig({ action: val })}
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "rename", label: "Rename Column" },
                      { value: "convert_dtype", label: "Convert Type" },
                      { value: "standardize_text", label: "Standardize Text" },
                      { value: "delete", label: "Delete Column" },
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="Column name"
                    value={String(selectedNode.data.config.column || "")}
                    onChange={(e) =>
                      updateSelectedConfig({ column: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  {selectedNode.data.config.action === "rename" && (
                    <input
                      type="text"
                      placeholder="New column name"
                      value={String(selectedNode.data.config.new_name || "")}
                      onChange={(e) =>
                        updateSelectedConfig({ new_name: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                    />
                  )}
                </>
              )}

              {selectedNode.data.nodeType === "row_filtering" && (
                <>
                  <input
                    type="text"
                    placeholder="Column name"
                    value={String(selectedNode.data.config.column || "")}
                    onChange={(e) =>
                      updateSelectedConfig({ column: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  <GlassSelect
                    ariaLabel="Filter operator"
                    value={String(
                      selectedNode.data.config.operator || "not_null"
                    )}
                    onChange={(val) => updateSelectedConfig({ operator: val })}
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "not_null", label: "Is Not Null" },
                      { value: "eq", label: "Equals" },
                      { value: "gt", label: "Greater Than" },
                      { value: "lt", label: "Less Than" },
                      { value: "contains", label: "Contains" },
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={String(selectedNode.data.config.value || "")}
                    onChange={(e) =>
                      updateSelectedConfig({ value: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                </>
              )}

              {selectedNode.data.nodeType === "aggregation" && (
                <>
                  <input
                    type="text"
                    placeholder="Group by (comma-separated)"
                    value={(
                      (selectedNode.data.config.group_by as string[]) || []
                    ).join(", ")}
                    onChange={(e) =>
                      updateSelectedConfig({
                        group_by: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  <input
                    type="text"
                    placeholder="Target column"
                    value={String(
                      selectedNode.data.config.target_column || ""
                    )}
                    onChange={(e) =>
                      updateSelectedConfig({ target_column: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  <GlassSelect
                    ariaLabel="Aggregation function"
                    value={String(selectedNode.data.config.agg_func || "sum")}
                    onChange={(val) => updateSelectedConfig({ agg_func: val })}
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "sum", label: "Sum" },
                      { value: "mean", label: "Average" },
                      { value: "count", label: "Count" },
                      { value: "min", label: "Min" },
                      { value: "max", label: "Max" },
                    ]}
                  />
                </>
              )}

              {selectedNode.data.nodeType === "output_generation" && (
                <>
                  <input
                    type="text"
                    placeholder="Output Dataset Name"
                    value={String(
                      selectedNode.data.config.output_name || "Pipeline Output"
                    )}
                    onChange={(e) =>
                      updateSelectedConfig({ output_name: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-white/15 px-2.5"
                  />
                  <GlassSelect
                    ariaLabel="Output format"
                    value={String(
                      selectedNode.data.config.output_format || "csv"
                    )}
                    onChange={(val) =>
                      updateSelectedConfig({ output_format: val })
                    }
                    triggerClassName="h-9 rounded-lg px-2.5 text-xs"
                    options={[
                      { value: "csv", label: "CSV" },
                      { value: "xlsx", label: "XLSX" },
                    ]}
                  />
                </>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Execution History & Logs Panel */}
      <Card className="p-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <SquashSegmentedToggle
            ariaLabel="Pipeline execution panel view"
            layoutId="pipeline-bottom-tabs"
            value={bottomTab}
            onChange={setBottomTab}
            options={[
              { value: "history", label: `Execution History (${executions.length})` },
              { value: "logs", label: "Execution Logs" },
            ]}
          />
        </div>

        {bottomTab === "history" ? (
          executions.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">
              No executions recorded for this workflow yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-white/[0.08]">
              {executions.map((exe) => (
                <div
                  key={exe.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {exe.id.slice(0, 8)}
                      </span>
                      <Badge
                        variant={
                          exe.status === "completed"
                            ? "success"
                            : exe.status === "failed"
                              ? "danger"
                              : "info"
                        }
                        className="capitalize"
                      >
                        {exe.status}
                      </Badge>
                      {exe.duration_ms !== null && (
                        <span className="font-mono text-[11px] text-slate-400">
                          {exe.duration_ms}ms
                        </span>
                      )}
                    </div>
                    {exe.error_message && (
                      <p className="mt-1 text-xs text-rose-200">
                        Failed at {exe.failed_node_id}: {exe.error_message}
                      </p>
                    )}
                    {(exe.output_dataset_ids || []).length > 0 && (
                      <div className="mt-1 flex gap-2">
                        {(exe.output_dataset_ids || []).map((dsId) => (
                          <Link
                            key={dsId}
                            to={`/app/datasets/${dsId}`}
                            className="text-xs font-semibold text-emerald-400 hover:underline"
                          >
                            View Output Dataset →
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setActiveExecution(exe);
                        applyExecutionStatusToNodes(exe);
                        setBottomTab("logs");
                      }}
                      className="text-xs"
                    >
                      Inspect Logs
                    </Button>
                    {canEdit && exe.status === "failed" && (
                      <Button
                        variant="accent"
                        onClick={() => handleRetry(exe.id)}
                        className="text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Retry
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : !activeExecution ? (
          <p className="mt-4 text-xs text-slate-400">
            Run a pipeline or click &quot;Inspect Logs&quot; on a history item.
          </p>
        ) : (
          <div className="mt-4 max-h-60 space-y-1.5 overflow-y-auto rounded-xl bg-white/[0.04] p-4 font-mono text-xs text-slate-200">
            {(activeExecution.logs || []).map((entry, idx) => (
              <div key={idx} className="flex gap-3">
                <span
                  className={
                    entry.level === "ERROR"
                      ? "text-rose-200"
                      : "text-emerald-400"
                  }
                >
                  [{entry.level}]
                </span>
                {entry.node_id && (
                  <span className="text-cyan-300">{entry.node_id}:</span>
                )}
                <span>{entry.message}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

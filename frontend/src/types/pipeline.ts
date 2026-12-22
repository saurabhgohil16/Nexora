export type PipelineNodeType =
  | "dataset_input"
  | "data_validation"
  | "missing_values"
  | "duplicate_removal"
  | "column_transform"
  | "row_filtering"
  | "aggregation"
  | "output_generation";

export interface PipelineNodeData extends Record<string, unknown> {
  nodeType: PipelineNodeType;
  label: string;
  config: Record<string, unknown>;
  execStatus?: "completed" | "failed" | "running" | "pending";
}

export interface PipelineWorkflow {
  id: string;
  workspace_id: string;
  created_by_id: string | null;
  name: string;
  description: string | null;
  nodes: Array<{
    id: string;
    type?: string;
    position: { x: number; y: number };
    data: PipelineNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface PipelineNodeStatusItem {
  status: "completed" | "failed";
  label: string;
  node_type: string;
  rows_in: number;
  rows_out: number;
  duration_ms: number;
  error: string | null;
}

export interface PipelineLogEntry {
  timestamp: string;
  level: "INFO" | "ERROR";
  node_id: string | null;
  message: string;
}

export interface PipelineExecution {
  id: string;
  workspace_id: string;
  workflow_id: string;
  triggered_by_id: string | null;
  status: "pending" | "running" | "completed" | "failed";
  execution_plan: string[];
  node_statuses: Record<string, PipelineNodeStatusItem>;
  logs: PipelineLogEntry[];
  output_dataset_ids: string[];
  failed_node_id: string | null;
  error_message: string | null;
  duration_ms: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

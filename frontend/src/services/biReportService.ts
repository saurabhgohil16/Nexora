import { apiClient } from "@/services/api";

export interface DashboardData {
  kpis: {
    total_datasets: number;
    total_records_processed: number;
    average_quality_score: number | null;
    total_pipeline_executions: number;
    successful_executions: number;
    failed_executions: number;
    total_saved_visualizations: number;
    total_trained_models: number;
  };
  trends: {
    dataset_uploads: { date: string; count: number; records: number }[];
    processing_activity: { date: string; count: number }[];
    quality_scores: { date: string; score: number; dataset_name: string }[];
    pipeline_executions: { date: string; completed: number; failed: number }[];
  };
  recent_datasets: {
    id: string;
    name: string;
    file_format: string;
    row_count: number | null;
    column_count: number | null;
    status: string;
    created_at: string;
  }[];
  recent_activities: {
    id: string;
    user_name: string | null;
    action_type: string;
    description: string;
    created_at: string;
  }[];
  recent_executions: {
    id: string;
    workflow_id: string;
    status: string;
    duration_ms: number | null;
    created_at: string;
  }[];
  model_summaries: {
    id: string;
    name: string;
    algorithm: string;
    task_type: string;
    target_column: string;
    status: string;
    primary_metric: number | null;
    created_at: string;
  }[];
}

export interface GeneratedReportItem {
  id: string;
  title: string;
  report_format: string;
  dataset_id: string | null;
  sections: Record<string, boolean>;
  created_at: string;
}

export const biReportService = {
  async getDashboard(workspaceId: string, days: number): Promise<DashboardData> {
    const { data } = await apiClient.get<DashboardData>(
      `/workspaces/${workspaceId}/dashboard`,
      { params: { days } }
    );
    return data;
  },

  async listReports(workspaceId: string): Promise<GeneratedReportItem[]> {
    const { data } = await apiClient.get<GeneratedReportItem[]>(
      `/workspaces/${workspaceId}/reports`
    );
    return data;
  },

  async exportReport(
    workspaceId: string,
    payload: {
      title: string;
      report_format: "pdf" | "xlsx" | "csv";
      dataset_id?: string | null;
      include_metadata: boolean;
      include_quality: boolean;
      include_eda: boolean;
      include_visualizations: boolean;
      include_pipelines: boolean;
      include_ml: boolean;
    }
  ): Promise<void> {
    const response = await apiClient.post(
      `/workspaces/${workspaceId}/reports/export`,
      payload,
      { responseType: "blob" }
    );
    const ext = payload.report_format;
    const slug = payload.title.toLowerCase().replace(/\s+/g, "_") || "nexora_report";
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

import { apiClient } from "@/services/api";
import type {
  ChartConfigPayload,
  ChartDataResponse,
  ChartType,
  EdaReport,
  SavedVisualization,
} from "@/types/visualization";

export const edaVisualizationService = {
  async getEda(workspaceId: string, datasetId: string): Promise<EdaReport> {
    const { data } = await apiClient.get<EdaReport>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/eda`
    );
    return data;
  },

  async previewChart(
    workspaceId: string,
    datasetId: string,
    chartType: ChartType,
    config: ChartConfigPayload
  ): Promise<ChartDataResponse> {
    const { data } = await apiClient.post<ChartDataResponse>(
      `/workspaces/${workspaceId}/visualizations/preview`,
      { dataset_id: datasetId, chart_type: chartType, config }
    );
    return data;
  },

  async list(workspaceId: string): Promise<SavedVisualization[]> {
    const { data } = await apiClient.get<SavedVisualization[]>(
      `/workspaces/${workspaceId}/visualizations`
    );
    return data;
  },

  async create(
    workspaceId: string,
    payload: {
      dataset_id: string;
      title: string;
      chart_type: ChartType;
      config: ChartConfigPayload;
    }
  ): Promise<SavedVisualization> {
    const { data } = await apiClient.post<SavedVisualization>(
      `/workspaces/${workspaceId}/visualizations`,
      payload
    );
    return data;
  },

  async update(
    workspaceId: string,
    vizId: string,
    payload: {
      title?: string;
      chart_type?: ChartType;
      config?: ChartConfigPayload;
    }
  ): Promise<SavedVisualization> {
    const { data } = await apiClient.patch<SavedVisualization>(
      `/workspaces/${workspaceId}/visualizations/${vizId}`,
      payload
    );
    return data;
  },

  async remove(workspaceId: string, vizId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/visualizations/${vizId}`);
  },
};

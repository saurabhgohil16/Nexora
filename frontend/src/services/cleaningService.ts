import { apiClient } from "@/services/api";
import type {
  CleaningOperationType,
  CleaningPreviewResponse,
  DataQualityReport,
  TransformationOperation,
} from "@/types/cleaning";
import type { DatasetDetail } from "@/types/dataset";

export const cleaningService = {
  async preview(
    workspaceId: string,
    datasetId: string,
    operationName: CleaningOperationType,
    parameters: Record<string, unknown>
  ): Promise<CleaningPreviewResponse> {
    const { data } = await apiClient.post<CleaningPreviewResponse>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/cleaning/preview`,
      { operation_name: operationName, parameters }
    );
    return data;
  },

  async apply(
    workspaceId: string,
    datasetId: string,
    operationName: CleaningOperationType,
    parameters: Record<string, unknown>
  ): Promise<TransformationOperation> {
    const { data } = await apiClient.post<TransformationOperation>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/cleaning/apply`,
      { operation_name: operationName, parameters }
    );
    return data;
  },

  async history(
    workspaceId: string,
    datasetId: string
  ): Promise<TransformationOperation[]> {
    const { data } = await apiClient.get<TransformationOperation[]>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/cleaning/history`
    );
    return data;
  },

  async restoreVersion(
    workspaceId: string,
    datasetId: string,
    versionNumber: number
  ): Promise<DatasetDetail> {
    const { data } = await apiClient.post<DatasetDetail>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/versions/${versionNumber}/restore`
    );
    return data;
  },

  async getQuality(
    workspaceId: string,
    datasetId: string
  ): Promise<DataQualityReport> {
    const { data } = await apiClient.get<DataQualityReport>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/quality`
    );
    return data;
  },

  async assessQuality(
    workspaceId: string,
    datasetId: string
  ): Promise<DataQualityReport> {
    const { data } = await apiClient.post<DataQualityReport>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/quality/assess`
    );
    return data;
  },
};

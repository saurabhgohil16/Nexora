import { apiClient } from "@/services/api";
import type {
  MLModelItem,
  MLPredictResponse,
  MLTrainPayload,
} from "@/types/ml";

export const mlService = {
  async listModels(workspaceId: string): Promise<MLModelItem[]> {
    const { data } = await apiClient.get<MLModelItem[]>(
      `/workspaces/${workspaceId}/ml/models`
    );
    return data;
  },

  async trainModel(
    workspaceId: string,
    payload: MLTrainPayload
  ): Promise<MLModelItem> {
    const { data } = await apiClient.post<MLModelItem>(
      `/workspaces/${workspaceId}/ml/models/train`,
      payload
    );
    return data;
  },

  async predict(
    workspaceId: string,
    modelId: string,
    records: Record<string, unknown>[]
  ): Promise<MLPredictResponse> {
    const { data } = await apiClient.post<MLPredictResponse>(
      `/workspaces/${workspaceId}/ml/models/${modelId}/predict`,
      { records }
    );
    return data;
  },

  async deleteModel(workspaceId: string, modelId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/ml/models/${modelId}`);
  },
};

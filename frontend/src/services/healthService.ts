import { apiClient } from "@/services/api";
import type { HealthResponse } from "@/types/health";

export async function fetchSystemHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>("/health", {
    validateStatus: (status) => status === 200 || status === 503,
  });
  return response.data;
}

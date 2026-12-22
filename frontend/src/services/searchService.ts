import { apiClient } from "@/services/api";

export type SearchResourceType =
  | "module"
  | "workspace"
  | "dataset"
  | "pipeline"
  | "report"
  | "ml_model"
  | "notification"
  | "academy"
  | "docs";

export interface SearchResultItem {
  id: string;
  type: SearchResourceType;
  title: string;
  description: string;
  destination: string;
  workspace_id?: string | null;
  workspace_name?: string | null;
  matched_reason?: string | null;
  score: number;
  updated_at?: string | null;
}

export interface SearchResponse {
  query: string;
  detected_intent?: string | null;
  expanded_terms: string[];
  suggestions: string[];
  results: SearchResultItem[];
  counts_by_type: Record<string, number>;
  total: number;
  page: number;
  page_size: number;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  category?: string | null;
  selected_resource_type?: string | null;
  selected_resource_id?: string | null;
  created_at: string;
}

export interface RecommendationItem {
  id: string;
  category: "next_step" | "recent_resource" | "academy" | "module";
  title: string;
  description: string;
  destination: string;
}

export interface RecommendationsResponse {
  recent_searches: SearchHistoryItem[];
  recommendations: RecommendationItem[];
}

export const searchService = {
  async search(params: {
    q: string;
    type?: string;
    sort?: "relevance" | "recent";
    workspace_id?: string;
    context_path?: string;
    page?: number;
    page_size?: number;
    signal?: AbortSignal;
  }): Promise<SearchResponse> {
    const { signal, ...rest } = params;
    const clean = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined && v !== "")
    );
    const { data } = await apiClient.get<SearchResponse>("/search", {
      params: clean,
      signal,
    });
    return data;
  },

  async getRecommendations(
    workspaceId?: string
  ): Promise<RecommendationsResponse> {
    const { data } = await apiClient.get<RecommendationsResponse>(
      "/search/recommendations",
      { params: workspaceId ? { workspace_id: workspaceId } : undefined }
    );
    return data;
  },

  async recordSearch(payload: {
    query: string;
    category?: string;
    selected_resource_type?: string;
    selected_resource_id?: string;
  }): Promise<void> {
    await apiClient.post("/search/history", payload);
  },

  async clearHistory(): Promise<void> {
    await apiClient.delete("/search/history");
  },
};

export const SEARCH_TYPE_LABELS: Record<SearchResourceType, string> = {
  module: "Module",
  workspace: "Workspace",
  dataset: "Dataset",
  pipeline: "Pipeline",
  report: "Report",
  ml_model: "ML Model",
  notification: "Notification",
  academy: "Academy",
  docs: "Docs",
};

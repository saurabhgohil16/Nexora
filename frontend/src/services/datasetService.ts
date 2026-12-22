import { apiClient } from "@/services/api";
import type {
  DatasetDetail,
  DatasetItem,
  DatasetListResponse,
  DatasetPreviewResponse,
  DatasetStatus,
  DatasetVersion,
} from "@/types/dataset";

export interface ListDatasetsParams {
  search?: string;
  file_format?: string;
  status?: DatasetStatus | "";
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export const datasetService = {
  async upload(
    workspaceId: string,
    file: File,
    name?: string
  ): Promise<DatasetDetail> {
    const formData = new FormData();
    formData.append("file", file);
    if (name && name.trim()) {
      formData.append("name", name.trim());
    }
    const { data } = await apiClient.post<DatasetDetail>(
      `/workspaces/${workspaceId}/datasets/upload`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return data;
  },

  async list(
    workspaceId: string,
    params: ListDatasetsParams = {}
  ): Promise<DatasetListResponse> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    );
    const { data } = await apiClient.get<DatasetListResponse>(
      `/workspaces/${workspaceId}/datasets`,
      { params: cleanParams }
    );
    return data;
  },

  async detail(workspaceId: string, datasetId: string): Promise<DatasetDetail> {
    const { data } = await apiClient.get<DatasetDetail>(
      `/workspaces/${workspaceId}/datasets/${datasetId}`
    );
    return data;
  },

  async preview(
    workspaceId: string,
    datasetId: string,
    page = 1,
    pageSize = 25
  ): Promise<DatasetPreviewResponse> {
    const { data } = await apiClient.get<DatasetPreviewResponse>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/preview`,
      { params: { page, page_size: pageSize } }
    );
    return data;
  },

  async rename(
    workspaceId: string,
    datasetId: string,
    name: string
  ): Promise<DatasetItem> {
    const { data } = await apiClient.patch<DatasetItem>(
      `/workspaces/${workspaceId}/datasets/${datasetId}`,
      { name }
    );
    return data;
  },

  async createVersion(
    workspaceId: string,
    datasetId: string,
    note?: string
  ): Promise<DatasetVersion> {
    const { data } = await apiClient.post<DatasetVersion>(
      `/workspaces/${workspaceId}/datasets/${datasetId}/versions`,
      { note }
    );
    return data;
  },

  async remove(workspaceId: string, datasetId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/datasets/${datasetId}`);
  },

  async download(
    workspaceId: string,
    datasetId: string,
    filename: string
  ): Promise<void> {
    const response = await apiClient.get(
      `/workspaces/${workspaceId}/datasets/${datasetId}/download`,
      { responseType: "blob" }
    );
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

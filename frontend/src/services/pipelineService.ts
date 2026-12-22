import { apiClient } from "@/services/api";
import type {
  PipelineExecution,
  PipelineWorkflow,
} from "@/types/pipeline";

export const pipelineService = {
  async list(workspaceId: string): Promise<PipelineWorkflow[]> {
    const { data } = await apiClient.get<PipelineWorkflow[]>(
      `/workspaces/${workspaceId}/pipelines`
    );
    return data;
  },

  async create(
    workspaceId: string,
    payload: {
      name: string;
      description?: string;
      nodes: PipelineWorkflow["nodes"];
      edges: PipelineWorkflow["edges"];
    }
  ): Promise<PipelineWorkflow> {
    const { data } = await apiClient.post<PipelineWorkflow>(
      `/workspaces/${workspaceId}/pipelines`,
      payload
    );
    return data;
  },

  async update(
    workspaceId: string,
    workflowId: string,
    payload: {
      name?: string;
      nodes?: PipelineWorkflow["nodes"];
      edges?: PipelineWorkflow["edges"];
    }
  ): Promise<PipelineWorkflow> {
    const { data } = await apiClient.patch<PipelineWorkflow>(
      `/workspaces/${workspaceId}/pipelines/${workflowId}`,
      payload
    );
    return data;
  },

  async validate(
    workspaceId: string,
    workflowId: string
  ): Promise<{ valid: boolean; execution_plan: string[]; message: string }> {
    const { data } = await apiClient.post(
      `/workspaces/${workspaceId}/pipelines/${workflowId}/validate`
    );
    return data;
  },

  async execute(
    workspaceId: string,
    workflowId: string
  ): Promise<PipelineExecution> {
    const { data } = await apiClient.post<PipelineExecution>(
      `/workspaces/${workspaceId}/pipelines/${workflowId}/execute`
    );
    return data;
  },

  async listExecutions(
    workspaceId: string,
    workflowId: string
  ): Promise<PipelineExecution[]> {
    const { data } = await apiClient.get<PipelineExecution[]>(
      `/workspaces/${workspaceId}/pipelines/${workflowId}/executions`
    );
    return data;
  },

  async getExecution(
    workspaceId: string,
    executionId: string
  ): Promise<PipelineExecution> {
    const { data } = await apiClient.get<PipelineExecution>(
      `/workspaces/${workspaceId}/pipelines/executions/${executionId}`
    );
    return data;
  },

  async retryExecution(
    workspaceId: string,
    executionId: string
  ): Promise<PipelineExecution> {
    const { data } = await apiClient.post<PipelineExecution>(
      `/workspaces/${workspaceId}/pipelines/executions/${executionId}/retry`
    );
    return data;
  },
};

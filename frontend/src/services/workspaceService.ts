import { apiClient } from "@/services/api";
import type {
  AddWorkspaceMemberPayload,
  CreateWorkspacePayload,
  UpdateWorkspacePayload,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@/types/workspace";

export const workspaceService = {
  async list(): Promise<Workspace[]> {
    const { data } = await apiClient.get<Workspace[]>("/workspaces");
    return data;
  },

  async create(payload: CreateWorkspacePayload): Promise<Workspace> {
    const { data } = await apiClient.post<Workspace>("/workspaces", payload);
    return data;
  },

  async update(
    workspaceId: string,
    payload: UpdateWorkspacePayload
  ): Promise<Workspace> {
    const { data } = await apiClient.patch<Workspace>(
      `/workspaces/${workspaceId}`,
      payload
    );
    return data;
  },

  async listMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    const { data } = await apiClient.get<WorkspaceMember[]>(
      `/workspaces/${workspaceId}/members`
    );
    return data;
  },

  async addMember(
    workspaceId: string,
    payload: AddWorkspaceMemberPayload
  ): Promise<WorkspaceMember> {
    const { data } = await apiClient.post<WorkspaceMember>(
      `/workspaces/${workspaceId}/members`,
      payload
    );
    return data;
  },

  async updateMemberRole(
    workspaceId: string,
    memberId: string,
    role: WorkspaceRole
  ): Promise<WorkspaceMember> {
    const { data } = await apiClient.patch<WorkspaceMember>(
      `/workspaces/${workspaceId}/members/${memberId}`,
      { role }
    );
    return data;
  },

  async removeMember(workspaceId: string, memberId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${memberId}`);
  },
};

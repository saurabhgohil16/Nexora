import { apiClient } from "@/services/api";

export interface ManagedWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  my_role: "owner" | "admin";
  member_count: number;
  dataset_count: number;
  pending_invitations: number;
  storage_bytes: number;
  created_at: string | null;
}

export interface WorkspaceAdminOverview {
  metrics: {
    managed_workspaces: number;
    total_members: number;
    pending_invitations: number;
    total_datasets: number;
    storage_bytes: number;
  };
  recent_activity: Array<{
    id: string;
    workspace_id: string;
    user_name: string | null;
    action_type: string;
    description: string;
    created_at: string | null;
  }>;
  checked_at: string;
}

export interface WorkspaceAdminMember {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: "owner" | "admin" | "editor" | "viewer";
  is_active: boolean;
  joined_at: string | null;
}

export interface WorkspaceInvitationItem {
  id: string;
  email: string;
  role: "admin" | "editor" | "viewer";
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string | null;
  created_at: string | null;
}

export interface WorkspaceAdminDataset {
  id: string;
  name: string;
  file_format: string;
  file_size_bytes: number;
  row_count: number | null;
  column_count: number | null;
  status: string;
  current_version: number;
  created_at: string | null;
}

export interface WorkspaceAdminActivity {
  id: string;
  user_name: string | null;
  action_type: string;
  description: string;
  created_at: string | null;
}

export interface WorkspaceAdminAuditLog {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  outcome: string;
  ip_address: string | null;
  details: Record<string, unknown>;
  created_at: string | null;
}

export interface WorkspaceAdminSettings {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export const workspaceAdminService = {
  async listWorkspaces(): Promise<ManagedWorkspace[]> {
    const { data } = await apiClient.get<ManagedWorkspace[]>(
      "/workspace-admin/workspaces"
    );
    return data;
  },

  async overview(): Promise<WorkspaceAdminOverview> {
    const { data } = await apiClient.get<WorkspaceAdminOverview>(
      "/workspace-admin/overview"
    );
    return data;
  },

  async listMembers(
    workspaceId: string,
    params?: { search?: string; role?: string }
  ): Promise<WorkspaceAdminMember[]> {
    const { data } = await apiClient.get<WorkspaceAdminMember[]>(
      `/workspace-admin/workspaces/${workspaceId}/members`,
      { params }
    );
    return data;
  },

  async updateMemberRole(
    workspaceId: string,
    memberId: string,
    role: "viewer" | "editor" | "admin"
  ): Promise<{ id: string; role: string }> {
    const { data } = await apiClient.patch<{ id: string; role: string }>(
      `/workspace-admin/workspaces/${workspaceId}/members/${memberId}`,
      { role }
    );
    return data;
  },

  async removeMember(workspaceId: string, memberId: string): Promise<void> {
    await apiClient.delete(
      `/workspace-admin/workspaces/${workspaceId}/members/${memberId}`
    );
  },

  async listInvitations(workspaceId: string): Promise<WorkspaceInvitationItem[]> {
    const { data } = await apiClient.get<WorkspaceInvitationItem[]>(
      `/workspace-admin/workspaces/${workspaceId}/invitations`
    );
    return data;
  },

  async inviteMember(
    workspaceId: string,
    payload: { email: string; role: "viewer" | "editor" | "admin"; expires_in_days?: number }
  ): Promise<WorkspaceInvitationItem> {
    const { data } = await apiClient.post<WorkspaceInvitationItem>(
      `/workspace-admin/workspaces/${workspaceId}/invitations`,
      payload
    );
    return data;
  },

  async revokeInvitation(workspaceId: string, invitationId: string): Promise<void> {
    await apiClient.delete(
      `/workspace-admin/workspaces/${workspaceId}/invitations/${invitationId}`
    );
  },

  async listDatasets(workspaceId: string): Promise<WorkspaceAdminDataset[]> {
    const { data } = await apiClient.get<WorkspaceAdminDataset[]>(
      `/workspace-admin/workspaces/${workspaceId}/datasets`
    );
    return data;
  },

  async listActivity(workspaceId: string): Promise<WorkspaceAdminActivity[]> {
    const { data } = await apiClient.get<WorkspaceAdminActivity[]>(
      `/workspace-admin/workspaces/${workspaceId}/activity`
    );
    return data;
  },

  async listAuditLogs(workspaceId: string): Promise<WorkspaceAdminAuditLog[]> {
    const { data } = await apiClient.get<WorkspaceAdminAuditLog[]>(
      `/workspace-admin/workspaces/${workspaceId}/audit-logs`
    );
    return data;
  },

  async getSettings(workspaceId: string): Promise<WorkspaceAdminSettings> {
    const { data } = await apiClient.get<WorkspaceAdminSettings>(
      `/workspace-admin/workspaces/${workspaceId}/settings`
    );
    return data;
  },

  async updateSettings(
    workspaceId: string,
    payload: { name?: string; description?: string }
  ): Promise<WorkspaceAdminSettings> {
    const { data } = await apiClient.patch<WorkspaceAdminSettings>(
      `/workspace-admin/workspaces/${workspaceId}/settings`,
      payload
    );
    return data;
  },
};

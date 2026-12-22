import { apiClient } from "@/services/api";
import type {
  ChangePasswordPayload,
  UpdateProfilePayload,
  User,
  UserPreferences,
} from "@/types/auth";
import type { Workspace, WorkspaceMember } from "@/types/workspace";

export interface ActiveSession {
  family_id: string;
  created_at: string;
  expires_at: string;
}

export interface SessionsListResponse {
  active_session_count: number;
  sessions: ActiveSession[];
}

export interface WorkspaceSettingsResponse {
  workspace: Workspace;
  members: WorkspaceMember[];
  can_edit: boolean;
  can_delete: boolean;
}

export interface UserPreferencesUpdatePayload {
  theme?: "light";
  default_workspace_id?: string | null;
  clear_default_workspace?: boolean;
  compact_dashboard?: boolean;
  default_landing_route?:
    | "/app"
    | "/app/datasets"
    | "/app/eda"
    | "/app/pipelines";
}

export const userService = {
  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>("/users/me");
    return data;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    const { data } = await apiClient.patch<User>("/users/me", payload);
    return data;
  },

  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await apiClient.post<User>("/users/me/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  async fetchAvatarBlobUrl(): Promise<string> {
    const { data } = await apiClient.get<Blob>("/users/me/avatar", {
      responseType: "blob",
    });
    return URL.createObjectURL(data);
  },

  async deleteAvatar(): Promise<User> {
    const { data } = await apiClient.delete<User>("/users/me/avatar");
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiClient.patch("/users/me/password", payload);
  },

  async listSessions(): Promise<SessionsListResponse> {
    const { data } =
      await apiClient.get<SessionsListResponse>("/users/me/sessions");
    return data;
  },

  async logoutAllSessions(): Promise<void> {
    await apiClient.post("/users/me/logout-all");
  },

  async getPreferences(): Promise<UserPreferences> {
    const { data } =
      await apiClient.get<UserPreferences>("/users/me/preferences");
    return data;
  },

  async updatePreferences(
    payload: UserPreferencesUpdatePayload
  ): Promise<UserPreferences> {
    const { data } = await apiClient.patch<UserPreferences>(
      "/users/me/preferences",
      payload
    );
    return data;
  },

  async deleteAccount(currentPassword: string): Promise<void> {
    await apiClient.delete("/users/me", {
      data: { current_password: currentPassword },
    });
  },

  async getWorkspaceSettings(
    workspaceId: string
  ): Promise<WorkspaceSettingsResponse> {
    const { data } = await apiClient.get<WorkspaceSettingsResponse>(
      `/workspaces/${workspaceId}/settings`
    );
    return data;
  },

  async updateWorkspaceSettings(
    workspaceId: string,
    payload: { name?: string; description?: string }
  ): Promise<WorkspaceSettingsResponse> {
    const { data } = await apiClient.patch<WorkspaceSettingsResponse>(
      `/workspaces/${workspaceId}/settings`,
      payload
    );
    return data;
  },

  async deleteWorkspace(workspaceId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}`);
  },
};

import axios from "axios";

import { tokenStorage } from "@/services/api";

const baseURL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const ADMIN_TOKEN_KEY = "nexora_admin_access_token";
const ADMIN_PROFILE_KEY = "nexora_admin_profile";

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  job_title: string | null;
  system_role: "USER" | "ADMIN" | "SUPER_ADMIN";
  is_active: boolean;
  workspace_count?: number;
  created_at?: string | null;
}

export interface AdminServiceStatus {
  status: string;
  detail: string;
}

export interface AdminOverview {
  metrics: {
    total_users: number;
    active_users: number;
    total_workspaces: number;
    total_datasets: number;
    total_dataset_versions: number;
    total_pipelines: number;
    total_executions: number;
    failed_executions: number;
    total_reports: number;
    total_models: number;
    total_storage_bytes: number;
  };
  services: {
    backend: AdminServiceStatus;
    postgresql: AdminServiceStatus;
    redis: AdminServiceStatus;
    storage: AdminServiceStatus;
  };
  recent_events: Array<{
    id: string;
    actor_email: string | null;
    action: string;
    target_type: string | null;
    target_id: string | null;
    outcome: string;
    created_at: string | null;
  }>;
  checked_at: string;
}

export interface AdminWorkspace {
  id: string;
  name: string;
  slug: string;
  owner_email: string | null;
  member_count: number;
  dataset_count: number;
  created_at: string | null;
}

export interface AdminDataset {
  id: string;
  name: string;
  workspace_id: string;
  file_format: string;
  file_size_bytes: number;
  row_count: number | null;
  column_count: number | null;
  status: string;
  current_version: number;
  created_at: string | null;
}

export interface AdminAuditLog {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  outcome: string;
  ip_address: string | null;
  details: Record<string, unknown>;
  created_at: string | null;
}

export interface AdminSystemHealth {
  checked_at: string;
  environment: string;
  services: {
    backend: AdminServiceStatus;
    postgresql: AdminServiceStatus;
    redis: AdminServiceStatus;
    storage: AdminServiceStatus;
  };
  failed_pipeline_jobs: number;
}

export interface AdminConfigItem {
  key: string;
  value: Record<string, unknown>;
  description: string | null;
  updated_at?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export const adminTokenStorage = {
  getToken: () => localStorage.getItem(ADMIN_TOKEN_KEY),
  getProfile: (): AdminUser | null => {
    try {
      const raw = localStorage.getItem(ADMIN_PROFILE_KEY);
      return raw ? (JSON.parse(raw) as AdminUser) : null;
    } catch {
      return null;
    }
  },
  setSession: (token: string, user: AdminUser) => {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    localStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_PROFILE_KEY);
  },
};

const adminClient = axios.create({
  baseURL: `${baseURL}/admin`,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

adminClient.interceptors.request.use((config) => {
  const token = adminTokenStorage.getToken() || tokenStorage.getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

adminClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.status === 401 &&
      !err.config?.url?.includes("/login")
    ) {
      adminTokenStorage.clear();
      window.dispatchEvent(new Event("nexora:admin-session-expired"));
    }
    return Promise.reject(err);
  }
);

export const adminService = {
  async login(email: string, password: string): Promise<{ access_token: string; user: AdminUser }> {
    const { data } = await adminClient.post("/login", { email, password });
    adminTokenStorage.setSession(data.access_token, data.user);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await adminClient.post("/logout");
    } finally {
      adminTokenStorage.clear();
    }
  },

  async me(): Promise<AdminUser> {
    const { data } = await adminClient.get("/me");
    localStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(data));
    return data;
  },

  async overview(): Promise<AdminOverview> {
    const { data } = await adminClient.get("/overview");
    return data;
  },

  async listUsers(params?: {
    search?: string;
    role?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AdminUser>> {
    const { data } = await adminClient.get("/users", { params });
    return data;
  },

  async updateUserStatus(userId: string, isActive: boolean): Promise<{ id: string; is_active: boolean }> {
    const { data } = await adminClient.patch(`/users/${userId}/status`, {
      is_active: isActive,
    });
    return data;
  },

  async updateUserRole(
    userId: string,
    systemRole: "USER" | "ADMIN" | "SUPER_ADMIN"
  ): Promise<{ id: string; system_role: string }> {
    const { data } = await adminClient.patch(`/users/${userId}/role`, {
      system_role: systemRole,
    });
    return data;
  },

  async listWorkspaces(params?: {
    search?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AdminWorkspace>> {
    const { data } = await adminClient.get("/workspaces", { params });
    return data;
  },

  async listDatasets(params?: {
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AdminDataset>> {
    const { data } = await adminClient.get("/datasets", { params });
    return data;
  },

  async systemHealth(): Promise<AdminSystemHealth> {
    const { data } = await adminClient.get("/system/health");
    return data;
  },

  async listAuditLogs(params?: {
    action?: string;
    outcome?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AdminAuditLog>> {
    const { data } = await adminClient.get("/audit-logs", { params });
    return data;
  },

  async listConfig(): Promise<AdminConfigItem[]> {
    const { data } = await adminClient.get("/config");
    return data;
  },

  async updateConfig(
    key: string,
    value: Record<string, unknown>,
    description?: string
  ): Promise<AdminConfigItem> {
    const { data } = await adminClient.patch(`/config/${encodeURIComponent(key)}`, {
      value,
      description,
    });
    return data;
  },
};

export function extractAdminError(err: unknown, fallback = "Request failed"): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (typeof first?.msg === "string") return first.msg;
    }
    if (err.message) return err.message;
  }
  return fallback;
}

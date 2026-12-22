export interface UserPreferences {
  theme: "light";
  default_workspace_id: string | null;
  compact_dashboard: boolean;
  default_landing_route: "/app" | "/app/datasets" | "/app/eda" | "/app/pipelines";
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  job_title: string | null;
  avatar_filename?: string | null;
  preferences?: Partial<UserPreferences>;
  is_active: boolean;
  system_role?: "USER" | "ADMIN" | "SUPER_ADMIN";
  created_at: string;
}

export interface TokenPairResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  full_name?: string;
  job_title?: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

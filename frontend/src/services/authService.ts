import { apiClient, tokenStorage } from "@/services/api";
import type {
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  TokenPairResponse,
  UpdateProfilePayload,
  User,
} from "@/types/auth";

export const authService = {
  async register(payload: RegisterPayload): Promise<TokenPairResponse> {
    const { data } = await apiClient.post<TokenPairResponse>(
      "/auth/register",
      payload
    );
    tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async login(payload: LoginPayload): Promise<TokenPairResponse> {
    const { data } = await apiClient.post<TokenPairResponse>(
      "/auth/login",
      payload
    );
    tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post("/auth/logout", { refresh_token: refreshToken });
      }
    } finally {
      tokenStorage.clear();
    }
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>("/auth/me");
    return data;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    const { data } = await apiClient.patch<User>("/auth/me", payload);
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiClient.post("/auth/change-password", payload);
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>(
      "/auth/forgot-password",
      { email }
    );
    return data;
  },

  async verifyResetToken(
    token: string
  ): Promise<{ valid: boolean; status: string; message: string }> {
    const { data } = await apiClient.post<{
      valid: boolean;
      status: string;
      message: string;
    }>("/auth/verify-reset-token", { token });
    return data;
  },

  async resetPassword(
    token: string,
    newPassword: string
  ): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>(
      "/auth/reset-password",
      { token, new_password: newPassword }
    );
    return data;
  },
};

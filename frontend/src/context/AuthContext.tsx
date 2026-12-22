import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { adminTokenStorage } from "@/services/adminService";
import { tokenStorage } from "@/services/api";
import { authService } from "@/services/authService";
import type { LoginPayload, RegisterPayload, User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await authService.getMe();
      setUser(me);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpired = () => {
      adminTokenStorage.clear();
      setUser(null);
      localStorage.removeItem("nexora_active_workspace_id");
      queryClient.clear();
    };
    window.addEventListener("nexora:session-expired", handleExpired);
    return () =>
      window.removeEventListener("nexora:session-expired", handleExpired);
  }, [queryClient]);

  const login = async (payload: LoginPayload): Promise<User> => {
    const res = await authService.login(payload);
    adminTokenStorage.clear();
    if (user && user.id !== res.user.id) {
      localStorage.removeItem("nexora_active_workspace_id");
      queryClient.clear();
    }
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: RegisterPayload): Promise<User> => {
    const res = await authService.register(payload);
    adminTokenStorage.clear();
    localStorage.removeItem("nexora_active_workspace_id");
    queryClient.clear();
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    await authService.logout();
    adminTokenStorage.clear();
    localStorage.removeItem("nexora_active_workspace_id");
    queryClient.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

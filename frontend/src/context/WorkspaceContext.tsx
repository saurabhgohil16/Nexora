import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { workspaceService } from "@/services/workspaceService";
import type { Workspace } from "@/types/workspace";

export const ACTIVE_WS_KEY = "nexora_active_workspace_id";

function readStoredWorkspaceId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_WS_KEY);
  } catch {
    return null;
  }
}

function writeStoredWorkspaceId(workspaceId: string | null): void {
  try {
    if (workspaceId) {
      localStorage.setItem(ACTIVE_WS_KEY, workspaceId);
    } else {
      localStorage.removeItem(ACTIVE_WS_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

interface WorkspaceContextValue {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  isLoading: boolean;
  workspaceNotice: string | null;
  dismissWorkspaceNotice: () => void;
  switchWorkspace: (workspaceId: string) => void;
  refreshWorkspaces: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(
  undefined
);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(() =>
    readStoredWorkspaceId()
  );
  const [resolvedForUserId, setResolvedForUserId] = useState<string | null>(
    null
  );
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);

  const {
    data: workspaces = [],
    isLoading: wsQueryLoading,
    isSuccess: wsQuerySuccess,
    isError: wsQueryError,
  } = useQuery({
    queryKey: ["workspaces", user?.id],
    queryFn: workspaceService.list,
    enabled: !authLoading && isAuthenticated && Boolean(user?.id),
  });

  useEffect(() => {
    // Never wipe persisted workspace ID while authentication is still initializing.
    if (authLoading) {
      return;
    }

    if (!isAuthenticated || !user?.id) {
      setActiveId(null);
      setResolvedForUserId(null);
      setWorkspaceNotice(null);
      return;
    }

    if (wsQueryError) {
      setResolvedForUserId(user.id);
      return;
    }

    if (!wsQuerySuccess) {
      return;
    }

    if (workspaces.length === 0) {
      setActiveId(null);
      writeStoredWorkspaceId(null);
      setResolvedForUserId(user.id);
      return;
    }

    const storedId = readStoredWorkspaceId();
    const candidateId = activeId ?? storedId;
    const candidateExists =
      candidateId !== null && workspaces.some((ws) => ws.id === candidateId);

    if (candidateExists && candidateId) {
      if (activeId !== candidateId) {
        setActiveId(candidateId);
      }
      if (storedId !== candidateId) {
        writeStoredWorkspaceId(candidateId);
      }
      setResolvedForUserId(user.id);
      return;
    }

    // Saved workspace no longer exists or user lost access.
    const hadStaleSelection = Boolean(storedId || activeId);
    const preferredId = user.preferences?.default_workspace_id;
    const preferredExists =
      Boolean(preferredId) && workspaces.some((ws) => ws.id === preferredId);
    const fallbackId = preferredExists
      ? (preferredId as string)
      : workspaces[0].id;

    setActiveId(fallbackId);
    writeStoredWorkspaceId(fallbackId);
    setResolvedForUserId(user.id);
    if (hadStaleSelection) {
      const fallbackName =
        workspaces.find((ws) => ws.id === fallbackId)?.name || "another workspace";
      setWorkspaceNotice(
        `Your previously selected workspace is no longer available. Switched to "${fallbackName}".`
      );
    }
  }, [
    authLoading,
    isAuthenticated,
    user,
    workspaces,
    wsQuerySuccess,
    wsQueryError,
    activeId,
  ]);

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      if (!workspaceId) return;
      if (workspaces.length > 0 && !workspaces.some((ws) => ws.id === workspaceId)) {
        return;
      }
      setActiveId(workspaceId);
      writeStoredWorkspaceId(workspaceId);
      setWorkspaceNotice(null);
      // Invalidate workspace-scoped data so stale data from the previous workspace never lingers.
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "workspaces",
      });
    },
    [workspaces, queryClient]
  );

  const refreshWorkspaces = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] });
  }, [queryClient, user?.id]);

  const dismissWorkspaceNotice = useCallback(() => {
    setWorkspaceNotice(null);
  }, []);

  const isInitializing =
    authLoading ||
    (isAuthenticated &&
      Boolean(user?.id) &&
      (wsQueryLoading || resolvedForUserId !== user?.id));

  // Never silently fall back to workspaces[0] while resolving or unvalidated.
  const activeWorkspace =
    !isInitializing && activeId
      ? workspaces.find((ws) => ws.id === activeId) ?? null
      : null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        isLoading: isInitializing,
        workspaceNotice,
        dismissWorkspaceNotice,
        switchWorkspace,
        refreshWorkspaces,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return context;
}

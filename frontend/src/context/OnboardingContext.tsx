import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { TOURS, type TourDefinition } from "@/data/tourDefinitions";
import {
  onboardingService,
  type ChecklistItem,
  type OnboardingProgress,
} from "@/services/onboardingService";

interface OnboardingContextValue {
  progress: OnboardingProgress | null;
  checklist: ChecklistItem[];
  completedCount: number;
  totalCount: number;
  isLoading: boolean;
  shouldShowWelcome: boolean;
  activeTour: TourDefinition | null;
  activeStepIndex: number;
  startTour: (tourId: string, resumeSaved?: boolean) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  finishTour: () => void;
  completeWelcomeAndStartTour: () => Promise<void>;
  skipWelcome: () => Promise<void>;
  setChecklistDismissed: (dismissed: boolean) => Promise<void>;
  setLastAcademySlug: (slug: string) => Promise<void>;
  resetTours: () => Promise<void>;
  refreshOnboarding: () => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue | undefined>(
  undefined
);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const queryKey = ["onboarding-status", activeWorkspace?.id];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => onboardingService.getStatus(activeWorkspace?.id),
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  const refreshOnboarding = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["onboarding-status"] });
  }, [queryClient]);

  const progress = data?.progress ?? null;
  const shouldShowWelcome = Boolean(
    isAuthenticated &&
      progress &&
      !progress.welcome_completed &&
      !progress.welcome_skipped &&
      !activeTourId
  );

  const activeTour = activeTourId ? TOURS[activeTourId] ?? null : null;

  const startTour = useCallback(
    (tourId: string, resumeSaved = false) => {
      const def = TOURS[tourId];
      if (!def) return;
      const savedIndex = resumeSaved
        ? progress?.tour_progress?.[tourId] ?? 0
        : 0;
      const clamped = Math.min(
        Math.max(0, savedIndex),
        Math.max(0, def.steps.length - 1)
      );
      setActiveTourId(tourId);
      setActiveStepIndex(clamped);
    },
    [progress]
  );

  const persistTourStep = useCallback(
    (tourId: string, step: number) => {
      void onboardingService
        .updateProgress({
          tour_step_update: { [tourId]: step },
          workspace_id: activeWorkspace?.id,
        })
        .then((updated) => {
          queryClient.setQueryData(queryKey, updated);
        })
        .catch(() => {});
    },
    [activeWorkspace?.id, queryClient, queryKey]
  );

  const finishTour = useCallback(() => {
    if (!activeTourId) return;
    const finishedId = activeTourId;
    setActiveTourId(null);
    setActiveStepIndex(0);
    void onboardingService
      .updateProgress({
        welcome_completed: true,
        complete_tour_id: finishedId,
        tour_step_update: { [finishedId]: 0 },
        workspace_id: activeWorkspace?.id,
      })
      .then((updated) => {
        queryClient.setQueryData(queryKey, updated);
      })
      .catch(() => {});
  }, [activeTourId, activeWorkspace?.id, queryClient, queryKey]);

  const nextStep = useCallback(() => {
    if (!activeTour || !activeTourId) return;
    if (activeStepIndex + 1 >= activeTour.steps.length) {
      finishTour();
      return;
    }
    const next = activeStepIndex + 1;
    setActiveStepIndex(next);
    persistTourStep(activeTourId, next);
  }, [activeStepIndex, activeTour, activeTourId, finishTour, persistTourStep]);

  const prevStep = useCallback(() => {
    if (!activeTourId || activeStepIndex <= 0) return;
    const prev = activeStepIndex - 1;
    setActiveStepIndex(prev);
    persistTourStep(activeTourId, prev);
  }, [activeStepIndex, activeTourId, persistTourStep]);

  const skipTour = useCallback(() => {
    if (!activeTourId) return;
    const currentId = activeTourId;
    setActiveTourId(null);
    void onboardingService
      .updateProgress({
        welcome_skipped: true,
        tour_step_update: { [currentId]: activeStepIndex },
        workspace_id: activeWorkspace?.id,
      })
      .then((updated) => {
        queryClient.setQueryData(queryKey, updated);
      })
      .catch(() => {});
  }, [activeStepIndex, activeTourId, activeWorkspace?.id, queryClient, queryKey]);

  const completeWelcomeAndStartTour = useCallback(async () => {
    const updated = await onboardingService.updateProgress({
      welcome_completed: true,
      workspace_id: activeWorkspace?.id,
    });
    queryClient.setQueryData(queryKey, updated);
    startTour("app-overview", false);
  }, [activeWorkspace?.id, queryClient, queryKey, startTour]);

  const skipWelcome = useCallback(async () => {
    const updated = await onboardingService.updateProgress({
      welcome_skipped: true,
      workspace_id: activeWorkspace?.id,
    });
    queryClient.setQueryData(queryKey, updated);
  }, [activeWorkspace?.id, queryClient, queryKey]);

  const setChecklistDismissed = useCallback(
    async (dismissed: boolean) => {
      const updated = await onboardingService.updateProgress({
        checklist_dismissed: dismissed,
        workspace_id: activeWorkspace?.id,
      });
      queryClient.setQueryData(queryKey, updated);
    },
    [activeWorkspace?.id, queryClient, queryKey]
  );

  const setLastAcademySlug = useCallback(
    async (slug: string) => {
      const updated = await onboardingService.updateProgress({
        last_academy_slug: slug,
        workspace_id: activeWorkspace?.id,
      });
      queryClient.setQueryData(queryKey, updated);
    },
    [activeWorkspace?.id, queryClient, queryKey]
  );

  const resetTours = useCallback(async () => {
    const updated = await onboardingService.resetTours(activeWorkspace?.id);
    queryClient.setQueryData(queryKey, updated);
  }, [activeWorkspace?.id, queryClient, queryKey]);

  return (
    <OnboardingContext.Provider
      value={{
        progress,
        checklist: data?.checklist ?? [],
        completedCount: data?.completed_count ?? 0,
        totalCount: data?.total_count ?? 9,
        isLoading,
        shouldShowWelcome,
        activeTour,
        activeStepIndex,
        startTour,
        nextStep,
        prevStep,
        skipTour,
        finishTour,
        completeWelcomeAndStartTour,
        skipWelcome,
        setChecklistDismissed,
        setLastAcademySlug,
        resetTours,
        refreshOnboarding,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return ctx;
}

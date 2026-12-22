import { apiClient } from "@/services/api";

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  route: string;
  completed: boolean;
  optional: boolean;
}

export interface OnboardingProgress {
  welcome_completed: boolean;
  welcome_skipped: boolean;
  completed_tours: string[];
  tour_progress: Record<string, number>;
  checklist_dismissed: boolean;
  last_academy_slug: string | null;
  last_updated_at: string;
}

export interface OnboardingStatusResponse {
  progress: OnboardingProgress;
  checklist: ChecklistItem[];
  completed_count: number;
  total_count: number;
}

export interface OnboardingProgressUpdatePayload {
  welcome_completed?: boolean;
  welcome_skipped?: boolean;
  complete_tour_id?: string;
  tour_step_update?: Record<string, number>;
  checklist_dismissed?: boolean;
  last_academy_slug?: string;
  workspace_id?: string;
}

export const onboardingService = {
  async getStatus(workspaceId?: string): Promise<OnboardingStatusResponse> {
    const { data } = await apiClient.get<OnboardingStatusResponse>(
      "/onboarding",
      { params: workspaceId ? { workspace_id: workspaceId } : undefined }
    );
    return data;
  },

  async updateProgress(
    payload: OnboardingProgressUpdatePayload
  ): Promise<OnboardingStatusResponse> {
    const { data } = await apiClient.patch<OnboardingStatusResponse>(
      "/onboarding/progress",
      payload
    );
    return data;
  },

  async resetTours(workspaceId?: string): Promise<OnboardingStatusResponse> {
    const { data } = await apiClient.post<OnboardingStatusResponse>(
      "/onboarding/reset-tours",
      null,
      { params: workspaceId ? { workspace_id: workspaceId } : undefined }
    );
    return data;
  },
};

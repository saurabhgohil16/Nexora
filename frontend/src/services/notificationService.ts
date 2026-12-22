import { apiClient } from "@/services/api";
import type {
  NotificationCategory,
  NotificationDestination,
  NotificationItem,
  NotificationListResponse,
} from "@/types/notification";

export const notificationService = {
  async list(params: {
    status?: "all" | "unread" | "read";
    category?: NotificationCategory | "";
    page?: number;
    page_size?: number;
  }): Promise<NotificationListResponse> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    );
    const { data } = await apiClient.get<NotificationListResponse>(
      "/notifications",
      { params: clean }
    );
    return data;
  },

  async getUnreadCount(): Promise<number> {
    const { data } = await apiClient.get<{ unread_count: number }>(
      "/notifications/unread-count"
    );
    return data.unread_count;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const { data } = await apiClient.patch<NotificationItem>(
      `/notifications/${id}/read`
    );
    return data;
  },

  async markUnread(id: string): Promise<NotificationItem> {
    const { data } = await apiClient.patch<NotificationItem>(
      `/notifications/${id}/unread`
    );
    return data;
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/notifications/${id}`);
  },

  async resolveDestination(id: string): Promise<NotificationDestination> {
    const { data } = await apiClient.get<NotificationDestination>(
      `/notifications/${id}/resolve`
    );
    return data;
  },

  async getPreferences(): Promise<Record<string, boolean>> {
    const { data } = await apiClient.get<{
      enabled_categories: Record<string, boolean>;
    }>("/notifications/preferences");
    return data.enabled_categories;
  },

  async updatePreferences(
    enabled_categories: Record<string, boolean>
  ): Promise<Record<string, boolean>> {
    const { data } = await apiClient.put<{
      enabled_categories: Record<string, boolean>;
    }>("/notifications/preferences", { enabled_categories });
    return data.enabled_categories;
  },
};

export type NotificationCategory =
  | "dataset_uploaded"
  | "dataset_processed"
  | "dataset_failed"
  | "cleaning_completed"
  | "quality_completed"
  | "pipeline_completed"
  | "pipeline_failed"
  | "ml_completed"
  | "ml_failed"
  | "report_generated"
  | "workspace_event";

export interface NotificationItem {
  id: string;
  user_id: string;
  workspace_id: string | null;
  category: NotificationCategory;
  title: string;
  message: string;
  resource_type: string | null;
  resource_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface NotificationDestination {
  valid: boolean;
  destination_path: string;
  reason?: string | null;
}

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  dataset_uploaded: "Dataset Uploaded",
  dataset_processed: "Dataset Processing Completed",
  dataset_failed: "Dataset Processing Failed",
  cleaning_completed: "Data Cleaning Completed",
  quality_completed: "Data Quality Completed",
  pipeline_completed: "Pipeline Execution Completed",
  pipeline_failed: "Pipeline Execution Failed",
  ml_completed: "ML Training Completed",
  ml_failed: "ML Training Failed",
  report_generated: "Report Generated",
  workspace_event: "Account & Workspace Events",
};

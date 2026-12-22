export type CleaningOperationType =
  | "detect_missing"
  | "fill_missing_numeric"
  | "fill_missing_categorical"
  | "remove_duplicates"
  | "rename_columns"
  | "delete_columns"
  | "convert_dtype"
  | "filter_rows"
  | "remove_unwanted_records"
  | "standardize_text"
  | "numeric_transform"
  | "sort_records";

export interface CleaningPreviewResponse {
  operation_name: string;
  affected_columns: string[];
  affected_rows: number;
  rows_before: number;
  rows_after: number;
  columns_before: number;
  columns_after: number;
  before_columns: string[];
  after_columns: string[];
  before_sample: Record<string, unknown>[];
  after_sample: Record<string, unknown>[];
}

export interface TransformationOperation {
  id: string;
  dataset_id: string;
  user_id: string | null;
  user_name: string | null;
  version_number: number;
  operation_name: string;
  parameters: Record<string, unknown>;
  status: "pending" | "running" | "completed" | "failed" | "restored";
  affected_rows: number;
  affected_columns: string[];
  error_message: string | null;
  executed_at: string;
}

export interface ColumnQualityMetric {
  column: string;
  dtype: string;
  missing_count: number;
  missing_pct: number;
  invalid_count: number;
  inconsistent_count: number;
  outlier_count: number;
  quality_score: number;
}

export interface QualityRecommendation {
  severity: "high" | "medium" | "low";
  column: string;
  message: string;
  suggested_operation: string;
}

export interface DataQualityReport {
  id: string;
  dataset_id: string;
  version_number: number;
  overall_score: number;
  completeness_score: number;
  uniqueness_score: number;
  validity_score: number;
  consistency_score: number;
  type_correctness_score: number;
  missing_pct: number;
  duplicate_pct: number;
  invalid_count: number;
  outlier_count: number;
  column_metrics: ColumnQualityMetric[];
  recommendations: QualityRecommendation[];
  created_at: string;
}

export type DatasetStatus = "pending" | "processing" | "ready" | "failed";

export interface ColumnSchemaItem {
  name: string;
  dtype: string;
  semantic_type: string;
  nullable: boolean;
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  sample_values: unknown[];
  min?: number | string | null;
  max?: number | string | null;
  mean?: number | null;
}

export interface ProfilingSummary {
  total_cells: number;
  total_missing: number;
  missing_pct: number;
  duplicate_rows: number;
  memory_bytes: number;
}

export interface DatasetVersion {
  id: string;
  dataset_id: string;
  version_number: number;
  note: string | null;
  file_format: string;
  file_size_bytes: number;
  row_count: number | null;
  column_count: number | null;
  created_at: string;
}

export interface DatasetItem {
  id: string;
  workspace_id: string;
  uploaded_by_id: string | null;
  name: string;
  original_filename: string;
  file_format: string;
  file_size_bytes: number;
  row_count: number | null;
  column_count: number | null;
  status: DatasetStatus;
  processing_error: string | null;
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface DatasetDetail extends DatasetItem {
  schema_json: ColumnSchemaItem[] | null;
  profiling_summary: ProfilingSummary | null;
  versions: DatasetVersion[];
}

export interface DatasetListResponse {
  items: DatasetItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DatasetPreviewRow {
  row_number: number;
  data: Record<string, unknown>;
}

export interface DatasetPreviewResponse {
  dataset_id: string;
  name: string;
  columns: string[];
  schema_json: ColumnSchemaItem[];
  rows: DatasetPreviewRow[];
  total_rows: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface NumericalStat {
  column: string;
  count: number;
  missing_count: number;
  mean: number;
  median: number;
  mode: number | null;
  min: number;
  max: number;
  variance: number;
  std_dev: number;
  q1: number;
  q3: number;
  iqr: number;
}

export interface CategoricalStat {
  column: string;
  unique_count: number;
  missing_count: number;
  most_frequent: string | null;
  top_categories: { value: string; count: number; percentage: number }[];
}

export interface EdaReport {
  summary: {
    row_count: number;
    column_count: number;
    numeric_columns: number;
    categorical_columns: number;
    total_missing: number;
    missing_pct: number;
  };
  numerical_stats: NumericalStat[];
  categorical_stats: CategoricalStat[];
  missing_values: { column: string; missing_count: number; missing_pct: number }[];
  correlations: {
    pearson: { columns: string[]; matrix: (number | null)[][] };
    spearman: { columns: string[]; matrix: (number | null)[][] };
  };
  distributions: {
    histograms: Record<
      string,
      { bin_label: string; bin_start: number; bin_end: number; count: number }[]
    >;
    box_plots: {
      column: string;
      min: number;
      q1: number;
      median: number;
      q3: number;
      max: number;
      iqr: number;
      outlier_count: number;
    }[];
    outlier_summaries: {
      column: string;
      outlier_count: number;
      lower_fence: number;
      upper_fence: number;
      sample_outliers: number[];
    }[];
  };
}

export type ChartType =
  | "bar"
  | "line"
  | "pie"
  | "scatter"
  | "histogram"
  | "area"
  | "heatmap";

export type AggregationType = "count" | "sum" | "avg" | "min" | "max";

export interface ChartFilterItem {
  column: string;
  operator: string;
  value?: string;
}

export interface ChartConfigPayload {
  x_axis?: string;
  y_axis?: string;
  aggregation: AggregationType;
  x_label?: string;
  y_label?: string;
  color: string;
  filters: ChartFilterItem[];
}

export interface SavedVisualization {
  id: string;
  workspace_id: string;
  dataset_id: string;
  created_by_id: string | null;
  title: string;
  chart_type: ChartType;
  config: ChartConfigPayload;
  created_at: string;
  updated_at: string;
}

export interface ChartDataResponse {
  chart_type: ChartType;
  data: { x: string | number; y: number }[];
  heatmap?: { columns: string[]; matrix: (number | null)[][] };
  meta: { total_points: number };
}

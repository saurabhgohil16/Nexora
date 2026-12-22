export type MLTaskType = "regression" | "classification";
export type MLTrainingStatus = "pending" | "training" | "ready" | "failed";

export interface FeatureSchemaItem {
  name: string;
  semantic_type: "numeric" | "categorical";
}

export interface MLModelItem {
  id: string;
  workspace_id: string;
  dataset_id: string;
  dataset_version: number;
  created_by_id: string | null;
  name: string;
  task_type: MLTaskType;
  algorithm: string;
  target_column: string;
  feature_columns: string[];
  feature_schema: FeatureSchemaItem[];
  hyperparameters: {
    test_size: number;
    random_state: number;
  };
  metrics: Record<string, unknown> | null;
  status: MLTrainingStatus;
  error_message: string | null;
  training_duration_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface MLTrainPayload {
  dataset_id: string;
  name: string;
  task_type: MLTaskType;
  algorithm: string;
  target_column: string;
  feature_columns: string[];
  test_size: number;
  random_state: number;
}

export interface MLPredictResponse {
  model_id: string;
  model_name: string;
  task_type: MLTaskType;
  predictions: {
    prediction: string | number;
    probabilities?: Record<string, number> | null;
  }[];
}

export interface DependencyStatus {
  status: "up" | "down";
  detail: string;
}

export interface HealthResponse {
  status: "healthy" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  dependencies: {
    postgresql: DependencyStatus;
    redis: DependencyStatus;
  };
}

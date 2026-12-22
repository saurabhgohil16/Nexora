import { Database, RefreshCw, Server, Cpu } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useSystemHealth } from "@/hooks/useHealth";

export function HomePage() {
  const { data, isLoading, isError, refetch, isFetching } = useSystemHealth();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-white">
            Platform Foundation
          </h1>
          <p className="text-sm text-slate-400">
            NEXORA Intelligent Data Analytics &amp; Engineering Platform — System Readiness
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? (
              <GlobalLoader mode="inline" size="sm" message="Refreshing..." />
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Refresh Status
              </>
            )}
          </Button>
          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0d645e]"
          >
            Open Swagger Docs
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card variant="hero" className="flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#CBD5E1]">
              API Gateway
            </span>
            <Server className="h-5 w-5 text-[#5EEAD4]" />
          </div>
          <div>
            <div className="text-2xl font-semibold tracking-tight">
              {isLoading
                ? "Checking..."
                : isError
                  ? "Unreachable"
                  : data?.status === "healthy"
                    ? "All Systems Healthy"
                    : "Degraded"}
            </div>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {data
                ? `${data.service} v${data.version} • ${data.environment}`
                : "FastAPI /api/v1/health"}
            </p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              PostgreSQL
            </span>
            <Database className="h-5 w-5 text-emerald-400" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xl font-semibold tabular-nums text-white">
                {data?.dependencies.postgresql.status === "up"
                  ? "Connected"
                  : isLoading
                    ? "Checking..."
                    : "Disconnected"}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-400">
                {data?.dependencies.postgresql.detail || "SQLAlchemy + Alembic"}
              </p>
            </div>
            <Badge
              variant={
                data?.dependencies.postgresql.status === "up"
                  ? "success"
                  : "danger"
              }
            >
              {data?.dependencies.postgresql.status?.toUpperCase() || "UNKNOWN"}
            </Badge>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              Redis &amp; Celery
            </span>
            <Cpu className="h-5 w-5 text-teal-400" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xl font-semibold tabular-nums text-white">
                {data?.dependencies.redis.status === "up"
                  ? "Connected"
                  : isLoading
                    ? "Checking..."
                    : "Disconnected"}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-400">
                {data?.dependencies.redis.detail || "Broker & Cache"}
              </p>
            </div>
            <Badge
              variant={
                data?.dependencies.redis.status === "up" ? "success" : "danger"
              }
            >
              {data?.dependencies.redis.status?.toUpperCase() || "UNKNOWN"}
            </Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}

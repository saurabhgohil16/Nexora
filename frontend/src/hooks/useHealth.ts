import { useQuery } from "@tanstack/react-query";

import { fetchSystemHealth } from "@/services/healthService";

export function useSystemHealth() {
  return useQuery({
    queryKey: ["system-health"],
    queryFn: fetchSystemHealth,
    refetchInterval: 30000,
    retry: 1,
  });
}

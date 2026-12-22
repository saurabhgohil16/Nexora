import type { User } from "@/types/auth";

export function getHomeRouteForRole(
  role?: User["system_role"] | string | null
): "/super-admin" | "/admin" | "/app" {
  const normalized = (role || "USER").toUpperCase();
  if (normalized === "SUPER_ADMIN") return "/super-admin";
  if (normalized === "ADMIN") return "/admin";
  return "/app";
}

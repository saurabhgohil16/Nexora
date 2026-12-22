import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  FolderKanban,
  GitBranch,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

import { cn } from "@/utils/cn";
import {
  adminService,
  extractAdminError,
  type AdminAuditLog,
  type AdminConfigItem,
  type AdminDataset,
  type AdminOverview,
  type AdminSystemHealth,
  type AdminUser,
  type AdminWorkspace,
} from "@/services/adminService";

export type AdminTab =
  | "overview"
  | "users"
  | "workspaces"
  | "datasets"
  | "health"
  | "audit"
  | "config";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

function StatusBadge({ status }: { status: string }) {
  const ok = ["up", "active", "success", "ready"].includes(status.toLowerCase());
  const warn = ["unavailable", "denied", "pending"].includes(status.toLowerCase());
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize",
        ok
          ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
          : warn
            ? "border-amber-400/30 bg-amber-500/15 text-amber-200"
            : "border-red-400/30 bg-red-500/15 text-red-200"
      )}
    >
      {ok ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
      {status}
    </span>
  );
}

export function AdminDashboardPage({
  activeTab,
  admin,
}: {
  activeTab: AdminTab;
  admin: AdminUser | null;
}) {
  const isSuperAdmin = (admin?.system_role || "").toUpperCase() === "SUPER_ADMIN";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [userSearch, setUserSearch] = useState("");
  const [workspaces, setWorkspaces] = useState<AdminWorkspace[]>([]);
  const [datasets, setDatasets] = useState<AdminDataset[]>([]);
  const [health, setHealth] = useState<AdminSystemHealth | null>(null);
  const [audits, setAudits] = useState<AdminAuditLog[]>([]);
  const [configs, setConfigs] = useState<AdminConfigItem[]>([]);

  // Config editor state
  const [cfgKey, setCfgKey] = useState("");
  const [cfgValue, setCfgValue] = useState("{}");
  const [cfgDesc, setCfgDesc] = useState("");

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === "overview") {
        setOverview(await adminService.overview());
      } else if (activeTab === "users") {
        const res = await adminService.listUsers({
          search: userSearch.trim() || undefined,
          page_size: 50,
        });
        setUsers(res.items);
        setUsersTotal(res.total);
      } else if (activeTab === "workspaces") {
        const res = await adminService.listWorkspaces({ page_size: 50 });
        setWorkspaces(res.items);
      } else if (activeTab === "datasets") {
        const res = await adminService.listDatasets({ page_size: 50 });
        setDatasets(res.items);
      } else if (activeTab === "health") {
        setHealth(await adminService.systemHealth());
      } else if (activeTab === "audit") {
        const res = await adminService.listAuditLogs({ page_size: 50 });
        setAudits(res.items);
      } else if (activeTab === "config") {
        setConfigs(await adminService.listConfig());
      }
    } catch (err) {
      setError(extractAdminError(err, "Failed to load admin data."));
    } finally {
      setLoading(false);
    }
  }, [activeTab, userSearch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function toggleUserStatus(user: AdminUser) {
    try {
      await adminService.updateUserStatus(user.id, !user.is_active);
      notify(
        `${user.email} has been ${user.is_active ? "suspended" : "reactivated"}.`
      );
      void loadData();
    } catch (err) {
      setError(extractAdminError(err, "Could not update user status."));
    }
  }

  async function changeUserRole(
    user: AdminUser,
    nextRole: "USER" | "ADMIN" | "SUPER_ADMIN"
  ) {
    if (nextRole === user.system_role) return;
    if (
      !window.confirm(
        `Change ${user.email}'s global role from ${user.system_role} to ${nextRole}? Active sessions for this user will be invalidated.`
      )
    ) {
      return;
    }
    try {
      await adminService.updateUserRole(user.id, nextRole);
      notify(`${user.email} role updated to ${nextRole}.`);
      void loadData();
    } catch (err) {
      setError(extractAdminError(err, "Could not update user role."));
    }
  }

  async function saveConfig() {
    if (!cfgKey.trim()) {
      setError("Configuration key is required.");
      return;
    }
    try {
      const parsed = JSON.parse(cfgValue) as Record<string, unknown>;
      await adminService.updateConfig(
        cfgKey.trim(),
        parsed,
        cfgDesc.trim() || undefined
      );
      notify(`Saved configuration "${cfgKey.trim()}".`);
      setCfgKey("");
      setCfgValue("{}");
      setCfgDesc("");
      void loadData();
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? "Configuration value must be valid JSON."
          : extractAdminError(err, "Could not save configuration.")
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-white/50">
          {activeTab === "overview" && overview
            ? `Last refreshed ${formatDate(overview.checked_at)}`
            : activeTab === "users"
              ? `${usersTotal} registered accounts`
              : "Live platform telemetry"}
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="sq-btn inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
          {toast}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
          <ShieldAlert className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !overview && activeTab === "overview" && (
        <div className="flex items-center justify-center py-20 text-white/50">
          <Loader2 className="mr-2 size-5 animate-spin text-emerald-400" />
          Loading platform metrics...
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === "overview" && overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Registered Users",
                value: overview.metrics.total_users,
                sub: `${overview.metrics.active_users} active`,
                icon: Users,
              },
              {
                label: "Workspaces",
                value: overview.metrics.total_workspaces,
                sub: "Isolated environments",
                icon: FolderKanban,
              },
              {
                label: "Datasets & Versions",
                value: overview.metrics.total_datasets,
                sub: `${overview.metrics.total_dataset_versions} versions • ${formatBytes(overview.metrics.total_storage_bytes)}`,
                icon: Database,
              },
              {
                label: "Pipeline Runs",
                value: overview.metrics.total_executions,
                sub: `${overview.metrics.failed_executions} failed • ${overview.metrics.total_models} ML models`,
                icon: GitBranch,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl transition hover:border-emerald-400/30"
                >
                  <div className="flex items-center justify-between text-white/60">
                    <span className="text-xs font-medium">{card.label}</span>
                    <Icon className="size-4 text-emerald-400" />
                  </div>
                  <div className="mt-3 text-3xl font-semibold tracking-tight text-white">
                    {card.value}
                  </div>
                  <p className="mt-1 text-xs text-white/50">{card.sub}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
                <HardDrive className="size-4 text-emerald-400" />
                Infrastructure Services
              </div>
              <div className="space-y-3">
                {Object.entries(overview.services).map(([name, svc]) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium capitalize text-white">
                        {name}
                      </div>
                      <div className="text-xs text-white/45">{svc.detail}</div>
                    </div>
                    <StatusBadge status={svc.status} />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="size-4 text-emerald-400" />
                Recent Administrative Events
              </div>
              <div className="space-y-2.5">
                {overview.recent_events.length === 0 ? (
                  <p className="py-6 text-center text-xs text-white/45">
                    No administrative events recorded yet.
                  </p>
                ) : (
                  overview.recent_events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">
                          {ev.action}
                        </div>
                        <div className="truncate text-white/45">
                          {ev.actor_email || "system"} • {formatDate(ev.created_at)}
                        </div>
                      </div>
                      <StatusBadge status={ev.outcome} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USERS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by email or name..."
              className="h-10 w-full rounded-xl border border-white/15 bg-black/35 pl-9 pr-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-emerald-400/50"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Workspaces</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => {
                  const isTargetSuper = u.system_role === "SUPER_ADMIN";
                  return (
                    <tr key={u.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">
                          {u.full_name || "—"}
                        </div>
                        <div className="text-xs text-white/50">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                            isTargetSuper
                              ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                              : u.system_role === "ADMIN"
                                ? "border-teal-400/30 bg-teal-500/15 text-teal-200"
                                : "border-white/15 bg-white/5 text-white/70"
                          )}
                        >
                          {u.system_role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.is_active ? "active" : "suspended"} />
                      </td>
                      <td className="px-4 py-3 text-white/70">
                        {u.workspace_count ?? 0}
                      </td>
                      <td className="px-4 py-3 text-xs text-white/50">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.id !== admin?.id ? (
                          <div className="inline-flex items-center gap-2">
                            {isSuperAdmin && (
                              <select
                                aria-label={`Role for ${u.email}`}
                                value={u.system_role}
                                onChange={(e) =>
                                  void changeUserRole(
                                    u,
                                    e.target.value as
                                      | "USER"
                                      | "ADMIN"
                                      | "SUPER_ADMIN"
                                  )
                                }
                                className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-xs text-white outline-none focus:border-emerald-400/50"
                              >
                                <option value="USER">USER</option>
                                <option value="ADMIN">ADMIN</option>
                                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                              </select>
                            )}
                            {!isTargetSuper && (
                              <button
                                type="button"
                                onClick={() => void toggleUserStatus(u)}
                                className={cn(
                                  "sq-btn rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                                  u.is_active
                                    ? "border-red-400/30 bg-red-500/10 text-red-200 hover:bg-red-500/20"
                                    : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                                )}
                              >
                                {u.is_active ? "Suspend" : "Reactivate"}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-white/35">Current Session</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* WORKSPACES */}
      {activeTab === "workspaces" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Datasets</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {workspaces.map((ws) => (
                <tr key={ws.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{ws.name}</div>
                    <div className="text-xs text-white/45">{ws.slug}</div>
                  </td>
                  <td className="px-4 py-3 text-white/70">
                    {ws.owner_email || "—"}
                  </td>
                  <td className="px-4 py-3 text-white/70">{ws.member_count}</td>
                  <td className="px-4 py-3 text-white/70">{ws.dataset_count}</td>
                  <td className="px-4 py-3 text-xs text-white/50">
                    {formatDate(ws.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* DATASETS (metadata-only) */}
      {activeTab === "datasets" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
          <div className="border-b border-white/10 px-4 py-3 text-xs text-white/50">
            Metadata-only inventory. Private row contents are never exposed in the admin console.
          </div>
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Dimensions</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {datasets.map((d) => (
                <tr key={d.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-medium text-white">{d.name}</td>
                  <td className="px-4 py-3 uppercase text-white/65">
                    {d.file_format}
                  </td>
                  <td className="px-4 py-3 text-white/70">
                    {formatBytes(d.file_size_bytes)}
                  </td>
                  <td className="px-4 py-3 text-white/65">
                    {d.row_count ?? "—"} × {d.column_count ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-white/65">v{d.current_version}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* HEALTH */}
      {activeTab === "health" && health && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(health.services).map(([name, svc]) => (
              <div
                key={name}
                className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium capitalize text-white">
                    {name}
                  </span>
                  <Activity className="size-4 text-emerald-400" />
                </div>
                <div className="mt-3">
                  <StatusBadge status={svc.status} />
                </div>
                <p className="mt-2 truncate text-xs text-white/45" title={svc.detail}>
                  {svc.detail}
                </p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 text-sm text-white/75 backdrop-blur-xl">
            Environment: <span className="font-semibold text-white">{health.environment}</span>{" "}
            • Failed pipeline jobs:{" "}
            <span className="font-semibold text-white">
              {health.failed_pipeline_jobs}
            </span>
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {audits.map((a) => (
                <tr key={a.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 text-xs text-white/50">
                    {formatDate(a.created_at)}
                  </td>
                  <td className="px-4 py-3 text-white/80">
                    {a.actor_email || "system"}
                  </td>
                  <td className="px-4 py-3 font-medium text-white">{a.action}</td>
                  <td className="px-4 py-3 text-xs text-white/55">
                    {a.target_type || "—"} {a.target_id ? `(${a.target_id.slice(0, 8)})` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.outcome} />
                  </td>
                  <td className="px-4 py-3 text-xs text-white/45">
                    {a.ip_address || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CONFIG */}
      {activeTab === "config" && (
        <div className="space-y-6">
          {isSuperAdmin && (
            <div className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl">
              <h2 className="text-sm font-semibold text-white">
                Add or Update Configuration (SUPER_ADMIN)
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={cfgKey}
                  onChange={(e) => setCfgKey(e.target.value)}
                  placeholder="Config key (e.g. max_upload_mb)"
                  className="h-10 rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-emerald-400/50"
                />
                <input
                  type="text"
                  value={cfgDesc}
                  onChange={(e) => setCfgDesc(e.target.value)}
                  placeholder="Description (optional)"
                  className="h-10 rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-emerald-400/50"
                />
              </div>
              <textarea
                rows={3}
                value={cfgValue}
                onChange={(e) => setCfgValue(e.target.value)}
                placeholder='{"enabled": true}'
                className="mt-3 w-full rounded-xl border border-white/15 bg-black/35 p-3 font-mono text-xs text-white outline-none focus:border-emerald-400/50"
              />
              <button
                type="button"
                onClick={() => void saveConfig()}
                className="sq-btn mt-3 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04120D] hover:bg-emerald-400"
              >
                Save Configuration
              </button>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {configs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-xs text-white/45"
                    >
                      No platform configuration entries yet.
                    </td>
                  </tr>
                ) : (
                  configs.map((c) => (
                    <tr key={c.key} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-mono text-xs text-emerald-300">
                        {c.key}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-white/75">
                        {JSON.stringify(c.value)}
                      </td>
                      <td className="px-4 py-3 text-xs text-white/55">
                        {c.description || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-white/45">
                        {formatDate(c.updated_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;

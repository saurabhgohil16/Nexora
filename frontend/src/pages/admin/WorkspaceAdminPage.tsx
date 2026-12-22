import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Database,
  FolderKanban,
  Loader2,
  MailPlus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import {
  workspaceAdminService,
  type ManagedWorkspace,
} from "@/services/workspaceAdminService";
import { cn } from "@/utils/cn";

export type WorkspaceAdminTab =
  | "overview"
  | "workspaces"
  | "members"
  | "invitations"
  | "datasets"
  | "activity"
  | "audit"
  | "settings"
  | "profile";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

const LIVE_REFETCH_MS = 15000;

export function WorkspaceAdminPage({
  activeTab,
  selectedWorkspace,
  workspaces,
  onSelectWorkspace,
}: {
  activeTab: WorkspaceAdminTab;
  selectedWorkspace: ManagedWorkspace | null;
  workspaces: ManagedWorkspace[];
  onSelectWorkspace: (id: string) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const wsId = selectedWorkspace?.id ?? "";

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [memberSearch, setMemberSearch] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"viewer" | "editor" | "admin">("editor");

  const [settingsName, setSettingsName] = useState("");
  const [settingsDesc, setSettingsDesc] = useState("");

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleError = (err: unknown, fallback: string) => {
    const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
    setErrorMsg(typeof detail === "string" ? detail : fallback);
  };

  // Queries with automatic fallback live polling
  const overviewQuery = useQuery({
    queryKey: ["ws-admin", "overview"],
    queryFn: () => workspaceAdminService.overview(),
    enabled: activeTab === "overview",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const membersQuery = useQuery({
    queryKey: ["ws-admin", "members", wsId, memberSearch],
    queryFn: () =>
      workspaceAdminService.listMembers(wsId, {
        search: memberSearch.trim() || undefined,
      }),
    enabled: Boolean(wsId) && activeTab === "members",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const invitationsQuery = useQuery({
    queryKey: ["ws-admin", "invitations", wsId],
    queryFn: () => workspaceAdminService.listInvitations(wsId),
    enabled: Boolean(wsId) && activeTab === "invitations",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const datasetsQuery = useQuery({
    queryKey: ["ws-admin", "datasets", wsId],
    queryFn: () => workspaceAdminService.listDatasets(wsId),
    enabled: Boolean(wsId) && activeTab === "datasets",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const activityQuery = useQuery({
    queryKey: ["ws-admin", "activity", wsId],
    queryFn: () => workspaceAdminService.listActivity(wsId),
    enabled: Boolean(wsId) && activeTab === "activity",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const auditQuery = useQuery({
    queryKey: ["ws-admin", "audit", wsId],
    queryFn: () => workspaceAdminService.listAuditLogs(wsId),
    enabled: Boolean(wsId) && activeTab === "audit",
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
  });

  const settingsQuery = useQuery({
    queryKey: ["ws-admin", "settings", wsId],
    queryFn: () => workspaceAdminService.getSettings(wsId),
    enabled: Boolean(wsId) && activeTab === "settings",
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setSettingsName(settingsQuery.data.name);
      setSettingsDesc(settingsQuery.data.description || "");
    }
  }, [settingsQuery.data]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["ws-admin"] });
  };

  // Mutations with immediate cache invalidation
  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: "viewer" | "editor" | "admin" }) =>
      workspaceAdminService.updateMemberRole(wsId, memberId, role),
    onSuccess: () => {
      invalidateAll();
      notify("Member role updated immediately.");
    },
    onError: (err) => handleError(err, "Could not update member role."),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => workspaceAdminService.removeMember(wsId, memberId),
    onSuccess: () => {
      invalidateAll();
      notify("Member removed from workspace.");
    },
    onError: (err) => handleError(err, "Could not remove member."),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      workspaceAdminService.inviteMember(wsId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      }),
    onSuccess: () => {
      setInviteEmail("");
      invalidateAll();
      notify("Invitation created.");
    },
    onError: (err) => handleError(err, "Could not send invitation."),
  });

  const revokeInviteMutation = useMutation({
    mutationFn: (invId: string) => workspaceAdminService.revokeInvitation(wsId, invId),
    onSuccess: () => {
      invalidateAll();
      notify("Invitation revoked.");
    },
    onError: (err) => handleError(err, "Could not revoke invitation."),
  });

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      workspaceAdminService.updateSettings(wsId, {
        name: settingsName.trim(),
        description: settingsDesc.trim(),
      }),
    onSuccess: () => {
      invalidateAll();
      notify("Workspace settings saved.");
    },
    onError: (err) => handleError(err, "Could not update workspace settings."),
  });

  if (workspaces.length === 0 && activeTab !== "profile") {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-[#0D1512]/80 p-10 text-center">
        <FolderKanban className="mx-auto size-10 text-emerald-400/70" />
        <h2 className="mt-4 text-lg font-semibold text-white">No Managed Workspaces</h2>
        <p className="mt-1 text-sm text-white/55">
          You are not currently assigned as an admin or owner of any workspace.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-white/50">
          {selectedWorkspace
            ? `Scoped to workspace: ${selectedWorkspace.name} (${selectedWorkspace.my_role})`
            : "Workspace-scoped administration"}
        </p>
        <button
          type="button"
          onClick={invalidateAll}
          className="sq-btn inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
        >
          <RefreshCw className="size-3.5" />
          Sync Now
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {overviewQuery.isLoading ? (
            <div className="flex items-center justify-center py-16 text-white/50">
              <Loader2 className="mr-2 size-5 animate-spin text-emerald-400" />
              Loading workspace telemetry...
            </div>
          ) : overviewQuery.data ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Managed Workspaces", value: overviewQuery.data.metrics.managed_workspaces, icon: FolderKanban },
                  { label: "Workspace Members", value: overviewQuery.data.metrics.total_members, icon: Users },
                  { label: "Pending Invitations", value: overviewQuery.data.metrics.pending_invitations, icon: MailPlus },
                  { label: "Datasets", value: overviewQuery.data.metrics.total_datasets, sub: formatBytes(overviewQuery.data.metrics.storage_bytes), icon: Database },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.label} className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl">
                      <div className="flex items-center justify-between text-xs text-white/60">
                        <span>{c.label}</span>
                        <Icon className="size-4 text-emerald-400" />
                      </div>
                      <div className="mt-3 text-3xl font-semibold text-white">{c.value}</div>
                      {c.sub && <p className="mt-1 text-xs text-white/45">{c.sub}</p>}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5 backdrop-blur-xl">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <Activity className="size-4 text-emerald-400" />
                  Recent Workspace Activity
                </div>
                <div className="space-y-2">
                  {overviewQuery.data.recent_activity.length === 0 ? (
                    <p className="py-6 text-center text-xs text-white/45">No activity yet.</p>
                  ) : (
                    overviewQuery.data.recent_activity.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="font-medium text-white">{ev.description}</span>
                          <div className="text-white/45">{ev.user_name || "System"} • {formatDate(ev.created_at)}</div>
                        </div>
                        <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                          {ev.action_type}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* MY WORKSPACES */}
      {activeTab === "workspaces" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => onSelectWorkspace(ws.id)}
              className={cn(
                "rounded-2xl border p-5 text-left transition backdrop-blur-xl",
                ws.id === wsId
                  ? "border-emerald-400/50 bg-emerald-500/10"
                  : "border-white/10 bg-[#0D1512]/80 hover:border-emerald-400/30"
              )}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">{ws.name}</h3>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                  {ws.my_role}
                </span>
              </div>
              <p className="mt-1 text-xs text-white/45">{ws.description || "No description"}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs text-white/65">
                <span>{ws.member_count} members</span>
                <span>{ws.dataset_count} datasets</span>
                <span>{ws.pending_invitations} pending invites</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* MEMBERS */}
      {activeTab === "members" && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search members..."
              className="h-10 w-full rounded-xl border border-white/15 bg-black/35 pl-9 pr-3 text-sm text-white outline-none focus:border-emerald-400/50"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80 backdrop-blur-xl">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(membersQuery.data ?? []).map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">{m.full_name}</div>
                      <div className="text-xs text-white/50">{m.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      {m.role === "owner" ? (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-200">
                          owner
                        </span>
                      ) : (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            updateRoleMutation.mutate({
                              memberId: m.id,
                              role: e.target.value as "viewer" | "editor" | "admin",
                            })
                          }
                          className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs text-white outline-none focus:border-emerald-400/50"
                        >
                          <option value="viewer">viewer</option>
                          <option value="editor">editor</option>
                          <option value="admin">admin</option>
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-white/50">{formatDate(m.joined_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {m.role !== "owner" ? (
                        <button
                          type="button"
                          onClick={() => removeMemberMutation.mutate(m.id)}
                          className="sq-btn inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </button>
                      ) : (
                        <span className="text-xs text-white/35">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INVITATIONS */}
      {activeTab === "invitations" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteMutation.mutate();
            }}
            className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-[#0D1512]/80 p-5"
          >
            <div className="min-w-[240px] flex-1">
              <label className="mb-1 block text-xs text-white/60">Email Address</label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="h-10 w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-white outline-none focus:border-emerald-400/50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "viewer" | "editor" | "admin")}
                className="h-10 rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-white outline-none"
              >
                <option value="viewer">viewer</option>
                <option value="editor">editor</option>
                <option value="admin">admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="sq-btn inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#04120D] hover:bg-emerald-400 disabled:opacity-60"
            >
              <MailPlus className="size-4" />
              Invite
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(invitationsQuery.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-white/45">
                      No invitations for this workspace.
                    </td>
                  </tr>
                ) : (
                  (invitationsQuery.data ?? []).map((inv) => (
                    <tr key={inv.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 text-white">{inv.email}</td>
                      <td className="px-4 py-3 text-white/75">{inv.role}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] capitalize text-white/80">
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-white/50">{formatDate(inv.expires_at)}</td>
                      <td className="px-4 py-3 text-right">
                        {inv.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => revokeInviteMutation.mutate(inv.id)}
                            className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DATASETS */}
      {activeTab === "datasets" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Rows × Cols</th>
                <th className="px-4 py-3">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(datasetsQuery.data ?? []).map((d) => (
                <tr key={d.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-medium text-white">{d.name}</td>
                  <td className="px-4 py-3 uppercase text-white/65">{d.file_format}</td>
                  <td className="px-4 py-3 text-white/70">{formatBytes(d.file_size_bytes)}</td>
                  <td className="px-4 py-3 text-white/65">{d.row_count ?? "—"} × {d.column_count ?? "—"}</td>
                  <td className="px-4 py-3 text-white/65">v{d.current_version}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ACTIVITY */}
      {activeTab === "activity" && (
        <div className="space-y-2.5">
          {(activityQuery.data ?? []).map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D1512]/80 px-4 py-3 text-xs">
              <div>
                <div className="font-medium text-white">{a.description}</div>
                <div className="text-white/45">{a.user_name || "System"} • {formatDate(a.created_at)}</div>
              </div>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                {a.action_type}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1512]/80">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(auditQuery.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 text-xs text-white/50">{formatDate(r.created_at)}</td>
                  <td className="px-4 py-3 text-white/80">{r.actor_email || "system"}</td>
                  <td className="px-4 py-3 font-medium text-white">{r.action}</td>
                  <td className="px-4 py-3 text-xs text-emerald-300">{r.outcome}</td>
                  <td className="px-4 py-3 text-xs text-white/45">{r.ip_address || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === "settings" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsMutation.mutate();
          }}
          className="max-w-xl space-y-4 rounded-2xl border border-white/10 bg-[#0D1512]/80 p-6"
        >
          <div>
            <label className="mb-1 block text-xs text-white/60">Workspace Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={settingsName}
              onChange={(e) => setSettingsName(e.target.value)}
              className="h-10 w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-white outline-none focus:border-emerald-400/50"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/60">Description</label>
            <textarea
              rows={3}
              value={settingsDesc}
              onChange={(e) => setSettingsDesc(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/35 p-3 text-sm text-white outline-none focus:border-emerald-400/50"
            />
          </div>
          <button
            type="submit"
            disabled={saveSettingsMutation.isPending}
            className="sq-btn inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#04120D] hover:bg-emerald-400 disabled:opacity-60"
          >
            <Save className="size-4" />
            Save Settings
          </button>
        </form>
      )}

      {/* PROFILE */}
      {activeTab === "profile" && (
        <div className="max-w-md space-y-3 rounded-2xl border border-white/10 bg-[#0D1512]/80 p-6">
          <div className="text-sm font-semibold text-white">{user?.full_name}</div>
          <div className="text-xs text-white/60">{user?.email}</div>
          <div className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-300">
            {user?.system_role || "USER"}
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkspaceAdminPage;

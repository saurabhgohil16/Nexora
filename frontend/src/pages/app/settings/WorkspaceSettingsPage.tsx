import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Trash2, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { ButtonHoldAndRelease } from "@/components/ui/hold-and-release-button";
import { useWorkspace } from "@/context/WorkspaceContext";
import { userService } from "@/services/userService";
import { workspaceService } from "@/services/workspaceService";
import type { WorkspaceRole } from "@/types/workspace";

export function WorkspaceSettingsPage() {
  const { activeWorkspace, refreshWorkspaces } = useWorkspace();
  const queryClient = useQueryClient();

  const workspaceId = activeWorkspace?.id;
  const {
    data: settingsData,
    isLoading,
    error: loadError,
  } = useQuery({
    queryKey: ["workspace-settings", workspaceId],
    queryFn: () => userService.getWorkspaceSettings(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, "owner">>("editor");
  const [isInviting, setIsInviting] = useState(false);

  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [isDeletingWs, setIsDeletingWs] = useState(false);

  useEffect(() => {
    if (settingsData?.workspace) {
      setName(settingsData.workspace.name);
      setDescription(settingsData.workspace.description || "");
    }
  }, [settingsData]);

  if (!activeWorkspace) {
    return (
      <div className="nexora-glass rounded-[22px] p-6 text-sm text-slate-400">
        Select a workspace from the topbar to manage its settings.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="nexora-glass rounded-[22px] p-8 shadow-sm">
        <GlobalLoader mode="section" message="Loading workspace settings..." />
      </div>
    );
  }

  if (loadError || !settingsData) {
    return (
      <div className="rounded-xl border border-[#991b1b]/25 bg-rose-500/15 p-6 text-sm text-rose-200">
        Unable to load workspace settings. You may not have access to this workspace.
      </div>
    );
  }

  const { workspace, members, can_edit, can_delete } = settingsData;

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (!can_edit) return;
    setMessage(null);
    setError(null);
    setIsSaving(true);
    try {
      await userService.updateWorkspaceSettings(workspace.id, {
        name: name.trim(),
        description: description.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["workspace-settings", workspace.id],
        }),
        refreshWorkspaces(),
      ]);
      setMessage("Workspace settings updated.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Failed to update workspace settings.";
      setError(detail);
    } finally {
      setIsSaving(false);
    }
  };

  const handleInviteMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!can_edit || !inviteEmail.trim()) return;
    setMessage(null);
    setError(null);
    setIsInviting(true);
    try {
      await workspaceService.addMember(workspace.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail("");
      await queryClient.invalidateQueries({
        queryKey: ["workspace-settings", workspace.id],
      });
      setMessage("Member added to workspace.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to add member.";
      setError(detail);
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (
    memberId: string,
    role: Exclude<WorkspaceRole, "owner">
  ) => {
    setMessage(null);
    setError(null);
    try {
      await workspaceService.updateMemberRole(workspace.id, memberId, role);
      await queryClient.invalidateQueries({
        queryKey: ["workspace-settings", workspace.id],
      });
      setMessage("Member role updated.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to update member role.";
      setError(detail);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setMessage(null);
    setError(null);
    try {
      await workspaceService.removeMember(workspace.id, memberId);
      await queryClient.invalidateQueries({
        queryKey: ["workspace-settings", workspace.id],
      });
      setMessage("Member removed.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to remove member.";
      setError(detail);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!can_delete || deleteConfirmName !== workspace.name) return;
    setIsDeletingWs(true);
    setError(null);
    try {
      await userService.deleteWorkspace(workspace.id);
      setDeleteConfirmName("");
      await refreshWorkspaces();
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to delete workspace.";
      setError(detail);
    } finally {
      setIsDeletingWs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nexora-glass rounded-[22px] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Workspace Details
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Manage metadata and permissions for <span className="font-medium text-white">{workspace.name}</span>.
            </p>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium capitalize text-emerald-200">
            Your Role: {workspace.role}
          </span>
        </div>

        {message && (
          <div className="mt-4 rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSaveDetails} className="mt-5 space-y-4 max-w-xl">
          <div>
            <label
              htmlFor="ws-name"
              className="block text-sm font-medium text-slate-200"
            >
              Workspace Name
            </label>
            <input
              id="ws-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!can_edit}
              required
              minLength={2}
              maxLength={120}
              className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none disabled:bg-white/[0.055] disabled:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="ws-desc"
              className="block text-sm font-medium text-slate-200"
            >
              Description
            </label>
            <textarea
              id="ws-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!can_edit}
              maxLength={500}
              className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none disabled:bg-white/[0.055] disabled:text-slate-400"
            />
          </div>

          <div className="text-xs text-slate-400">
            Slug: <code className="rounded bg-white/[0.055] px-1.5 py-0.5">{workspace.slug}</code> · Created{" "}
            {new Date(workspace.created_at).toLocaleDateString()}
          </div>

          {can_edit ? (
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
            >
              {isSaving && (
                <GlobalLoader mode="inline" size="sm" color="#042F1E" />
              )}
              Save Workspace
            </button>
          ) : (
            <p className="text-xs text-slate-400">
              Only workspace owners and admins can edit workspace details.
            </p>
          )}
        </form>
      </div>

      <div className="nexora-glass rounded-[22px] p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Workspace Members ({members.length})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Review member access roles across this workspace.
          </p>
        </div>

        {can_edit && (
          <form
            onSubmit={handleInviteMember}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-white/10 bg-white/[0.055] p-4"
          >
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="ws-invite-email"
                className="block text-xs font-medium text-slate-300"
              >
                Add Existing User by Email
              </label>
              <input
                id="ws-invite-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com"
                required
                className="mt-1 w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="ws-invite-role"
                className="block text-xs font-medium text-slate-300"
              >
                Role
              </label>
              <GlassSelect
                id="ws-invite-role"
                ariaLabel="Invite role"
                value={inviteRole}
                onChange={(val) =>
                  setInviteRole(val as Exclude<WorkspaceRole, "owner">)
                }
                className="mt-1 w-32"
                triggerClassName="h-9 rounded-lg px-3 text-xs"
                options={[
                  { value: "admin", label: "Admin" },
                  { value: "editor", label: "Editor" },
                  { value: "viewer", label: "Viewer" },
                ]}
              />
            </div>
            <button
              type="submit"
              disabled={isInviting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
            >
              {isInviting ? (
                <GlobalLoader mode="inline" size="sm" color="#042F1E" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              Add Member
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Member</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Joined</th>
                {can_edit && <th className="py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {members.map((member) => (
                <tr key={member.id}>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-white">
                      {member.full_name}
                    </div>
                    <div className="text-xs text-slate-400">{member.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    {can_edit && member.role !== "owner" ? (
                      <GlassSelect
                        ariaLabel={`Role for ${member.full_name}`}
                        value={member.role}
                        onChange={(val) =>
                          handleRoleChange(
                            member.id,
                            val as Exclude<WorkspaceRole, "owner">
                          )
                        }
                        className="w-28"
                        triggerClassName="h-8 rounded-lg px-2 text-xs"
                        options={[
                          { value: "admin", label: "Admin" },
                          { value: "editor", label: "Editor" },
                          { value: "viewer", label: "Viewer" },
                        ]}
                      />
                    ) : (
                      <span className="rounded-full bg-white/[0.055] px-2.5 py-0.5 text-xs font-medium capitalize text-slate-200">
                        {member.role}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-400">
                    {new Date(member.joined_at).toLocaleDateString()}
                  </td>
                  {can_edit && (
                    <td className="py-3 text-right">
                      {member.role !== "owner" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-200 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {can_delete && (
        <div className="rounded-xl border border-[#991b1b]/25 bg-rose-950/20 p-6 space-y-3">
          <div className="flex items-center gap-2 text-rose-200">
            <ShieldAlert className="h-5 w-5" />
            <h3 className="text-base font-semibold">Delete Workspace</h3>
          </div>
          <p className="text-sm text-slate-300">
            Permanently delete <span className="font-semibold text-white">{workspace.name}</span> and all datasets, pipelines, models, and reports inside it. Type the workspace name below to confirm.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              placeholder={`Type "${workspace.name}" to confirm`}
              className="w-full max-w-xs rounded-lg border border-rose-200 bg-white/[0.04] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
            />
            <ButtonHoldAndRelease
              label="Hold to Delete Workspace"
              holdingLabel="Keep holding..."
              holdDuration={2200}
              loading={isDeletingWs}
              disabled={deleteConfirmName !== workspace.name || isDeletingWs}
              onHoldComplete={handleDeleteWorkspace}
            />
          </div>
        </div>
      )}
    </div>
  );
}

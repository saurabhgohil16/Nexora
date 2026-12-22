import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { ButtonHoldAndRelease } from "@/components/ui/hold-and-release-button";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { userService } from "@/services/userService";

export function AccountManagementPage() {
  const { user, logout } = useAuth();
  const { workspaces } = useWorkspace();
  const navigate = useNavigate();

  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const ownedWorkspaces = workspaces.filter((ws) => ws.role === "owner");
  const sharedWorkspaces = workspaces.filter((ws) => ws.role !== "owner");

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (confirmText !== "DELETE") {
      setError('Please type "DELETE" to confirm account deletion.');
      return;
    }
    setError(null);
    setIsDeleting(true);
    try {
      await userService.deleteAccount(password);
      await logout();
      navigate("/", { replace: true });
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to delete account. Verify your password.";
      setError(detail);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nexora-glass rounded-[22px] p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Account Overview
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Review your NEXORA account status and workspace ownership summary.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
            <div className="text-xs font-medium text-slate-400">
              Account Status
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              {user.is_active ? "Active" : "Inactive"}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
            <div className="text-xs font-medium text-slate-400">
              Authentication Method
            </div>
            <div className="mt-1.5 text-sm font-semibold text-white">
              Email & Password (JWT)
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
            <div className="text-xs font-medium text-slate-400">
              Owned Workspaces
            </div>
            <div className="mt-1.5 text-sm font-semibold text-white">
              {ownedWorkspaces.length}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
            <div className="text-xs font-medium text-slate-400">
              Shared Memberships
            </div>
            <div className="mt-1.5 text-sm font-semibold text-white">
              {sharedWorkspaces.length}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rose-200 bg-white/[0.04] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-rose-200">
          <ShieldAlert className="h-5 w-5" />
          <h2 className="text-lg font-semibold">Delete Account</h2>
        </div>

        <div className="rounded-lg border border-[#b45309]/25 bg-amber-500/15 p-4 text-sm text-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            What happens when you delete your account:
          </div>
          <ul className="list-disc pl-5 text-xs space-y-1">
            <li>
              Your profile, avatar, preferences, notifications, and active sessions are permanently removed.
            </li>
            <li>
              {ownedWorkspaces.length} workspace(s) you own—and their datasets, cleaning versions, pipelines, ML models, and reports—will be permanently deleted.
            </li>
            <li>
              {sharedWorkspaces.length} shared workspace(s) owned by other users will remain intact; only your membership will be removed.
            </li>
          </ul>
        </div>

        {!showConfirm ? (
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="rounded-lg border border-[#991b1b]/35 bg-rose-500/15 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/25 transition-colors"
          >
            Request Account Deletion
          </button>
        ) : (
          <form
            id="account-delete-form"
            onSubmit={handleDeleteAccount}
            className="space-y-4 max-w-md pt-2"
          >
            {error && (
              <div className="rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="del-confirm-text"
                className="block text-sm font-medium text-slate-200"
              >
                Type <span className="font-mono font-semibold">DELETE</span> to confirm
              </label>
              <input
                id="del-confirm-text"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-rose-200 px-3.5 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="del-password"
                className="block text-sm font-medium text-slate-200"
              >
                Current Password
              </label>
              <input
                id="del-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-rose-200 px-3.5 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <ButtonHoldAndRelease
                label="Hold to Delete Account"
                holdingLabel="Keep holding..."
                holdDuration={2200}
                loading={isDeleting}
                disabled={isDeleting || confirmText !== "DELETE" || !password}
                onHoldComplete={() => {
                  const form = document.querySelector<HTMLFormElement>(
                    "#account-delete-form"
                  );
                  form?.requestSubmit();
                }}
              />
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setShowConfirm(false);
                  setConfirmText("");
                  setPassword("");
                  setError(null);
                }}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, LogOut, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useAuth } from "@/context/AuthContext";
import { userService } from "@/services/userService";

export function SecuritySettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ["user-sessions"],
    queryFn: userService.listSessions,
  });

  const strengthChecks = [
    { label: "At least 8 characters", met: newPassword.length >= 8 },
    { label: "Contains an uppercase letter", met: /[A-Z]/.test(newPassword) },
    { label: "Contains a lowercase letter", met: /[a-z]/.test(newPassword) },
    {
      label: "Contains a number or symbol",
      met: /[0-9!@#$%^&*(),.?":{}|<>]/.test(newPassword),
    },
  ];

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await userService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(
        "Password updated and active refresh tokens revoked. Please sign in again on other devices."
      );
      await queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to update password.";
      setPasswordError(detail);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogoutCurrent = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const handleLogoutAll = async () => {
    setIsRevokingAll(true);
    try {
      await userService.logoutAllSessions();
      await logout();
      navigate("/", { replace: true });
    } finally {
      setIsRevokingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nexora-glass rounded-[22px] p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-white">Change Password</h2>
        <p className="mt-1 text-sm text-slate-400">
          Verify your current password before setting a new one. Updating your password revokes all active refresh sessions.
        </p>

        {passwordMessage && (
          <div className="mt-4 rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
            {passwordMessage}
          </div>
        )}
        {passwordError && (
          <div className="mt-4 rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
            {passwordError}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="mt-5 space-y-4 max-w-lg">
          <div>
            <label
              htmlFor="sec-current-password"
              className="block text-sm font-medium text-slate-200"
            >
              Current Password
            </label>
            <input
              id="sec-current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="sec-new-password"
              className="block text-sm font-medium text-slate-200"
            >
              New Password
            </label>
            <input
              id="sec-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.055] p-3.5 space-y-1.5">
            <div className="text-xs font-medium text-slate-300">
              Password strength guidance
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {strengthChecks.map((check) => (
                <div
                  key={check.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    check.met ? "text-emerald-200" : "text-slate-400"
                  }`}
                >
                  {check.met ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{check.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="sec-confirm-password"
              className="block text-sm font-medium text-slate-200"
            >
              Confirm New Password
            </label>
            <input
              id="sec-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isUpdatingPassword}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
          >
            {isUpdatingPassword && (
              <GlobalLoader mode="inline" size="sm" color="#042F1E" />
            )}
            Update Password
          </button>
        </form>
      </div>

      <div className="nexora-glass rounded-[22px] p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Active Sessions
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Review active refresh-token sessions and sign out from your current device or all devices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLogoutCurrent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out Current Session
            </button>
            <button
              type="button"
              disabled={isRevokingAll}
              onClick={handleLogoutAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-60 transition-colors"
            >
              {isRevokingAll ? (
                <GlobalLoader mode="inline" size="sm" color="#BE123C" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              Sign Out All Sessions
            </button>
          </div>
        </div>

        <div className="mt-4">
          {sessionsLoading ? (
            <GlobalLoader mode="section" message="Loading active sessions..." />
          ) : !sessionsData || sessionsData.sessions.length === 0 ? (
            <p className="text-sm text-slate-400">
              No active refresh-token sessions found.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {sessionsData.sessions.map((session, index) => (
                <div
                  key={session.family_id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <div className="font-medium text-white">
                      Session {index + 1}{" "}
                      <span className="ml-1.5 rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-200">
                        Active
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Token family: {session.family_id.slice(0, 8)}...
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-400">
                    <div>
                      Started: {new Date(session.created_at).toLocaleString()}
                    </div>
                    <div>
                      Expires: {new Date(session.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

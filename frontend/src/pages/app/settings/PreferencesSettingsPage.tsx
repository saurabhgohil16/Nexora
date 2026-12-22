import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { userService } from "@/services/userService";
import type { UserPreferences } from "@/types/auth";

export function PreferencesSettingsPage() {
  const { refreshUser } = useAuth();
  const { workspaces } = useWorkspace();

  const { data: prefs, isLoading } = useQuery({
    queryKey: ["user-preferences"],
    queryFn: userService.getPreferences,
  });

  const [defaultWorkspaceId, setDefaultWorkspaceId] = useState<string>("");
  const [defaultLandingRoute, setDefaultLandingRoute] = useState<
    UserPreferences["default_landing_route"]
  >("/app");
  const [compactDashboard, setCompactDashboard] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefs) {
      setDefaultWorkspaceId(prefs.default_workspace_id || "");
      setDefaultLandingRoute(prefs.default_landing_route || "/app");
      setCompactDashboard(Boolean(prefs.compact_dashboard));
    }
  }, [prefs]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setIsSaving(true);
    try {
      await userService.updatePreferences({
        theme: "light",
        default_workspace_id: defaultWorkspaceId || null,
        clear_default_workspace: defaultWorkspaceId === "",
        compact_dashboard: compactDashboard,
        default_landing_route: defaultLandingRoute,
      });
      await refreshUser();
      setMessage("Preferences saved.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to save preferences.";
      setError(detail);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="nexora-glass rounded-[22px] p-8 shadow-sm">
        <GlobalLoader mode="section" message="Loading preferences..." />
      </div>
    );
  }

  return (
    <div className="nexora-glass rounded-[22px] p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-white">
        Application Preferences
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Configure your default workspace, startup view, and dashboard display density.
      </p>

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

      <form onSubmit={handleSave} className="mt-6 space-y-5 max-w-xl">
        <div>
          <label className="block text-sm font-medium text-slate-200">
            Interface Theme
          </label>
          <div className="mt-1.5 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.055] px-3.5 py-2.5">
            <div>
              <div className="text-sm font-medium text-white">
                NEXORA Light Enterprise
              </div>
              <div className="text-xs text-slate-400">
                Standard high-contrast light analytical theme.
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
              Active
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="pref-default-ws"
            className="block text-sm font-medium text-slate-200"
          >
            Default Workspace
          </label>
          <GlassSelect
            id="pref-default-ws"
            ariaLabel="Default Workspace"
            value={defaultWorkspaceId}
            onChange={setDefaultWorkspaceId}
            className="mt-1.5"
            options={[
              { value: "", label: "First available workspace" },
              ...workspaces.map((ws) => ({
                value: ws.id,
                label: `${ws.name} (${ws.role})`,
              })),
            ]}
          />
          <p className="mt-1 text-xs text-slate-400">
            Automatically selected when signing in on a new browser session.
          </p>
        </div>

        <div>
          <label
            htmlFor="pref-landing-route"
            className="block text-sm font-medium text-slate-200"
          >
            Default Starting View
          </label>
          <GlassSelect
            id="pref-landing-route"
            ariaLabel="Default Starting View"
            value={defaultLandingRoute}
            onChange={(val) =>
              setDefaultLandingRoute(
                val as UserPreferences["default_landing_route"]
              )
            }
            className="mt-1.5"
            options={[
              { value: "/app", label: "BI Dashboard Overview" },
              { value: "/app/datasets", label: "Dataset Management" },
              { value: "/app/eda", label: "Exploratory Analysis & Charts" },
              { value: "/app/pipelines", label: "Visual Pipeline Builder" },
            ]}
          />
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-white/10 p-3.5 cursor-pointer hover:bg-white/[0.06]">
          <input
            type="checkbox"
            checked={compactDashboard}
            onChange={(e) => setCompactDashboard(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-white/15 text-emerald-200 focus:ring-emerald-500/40"
          />
          <div>
            <div className="text-sm font-medium text-white">
              Compact Dashboard Cards
            </div>
            <div className="text-xs text-slate-400">
              Use tighter spacing for KPI cards and analytical tables.
            </div>
          </div>
        </label>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
        >
          {isSaving && <GlobalLoader mode="inline" size="sm" color="#042F1E" />}
          Save Preferences
        </button>
      </form>
    </div>
  );
}

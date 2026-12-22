import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { notificationService } from "@/services/notificationService";
import {
  NOTIFICATION_CATEGORY_LABELS,
  type NotificationCategory,
} from "@/types/notification";

const NOTIFICATION_GROUPS: Array<{
  title: string;
  description: string;
  categories: NotificationCategory[];
}> = [
  {
    title: "Dataset Processing",
    description: "Uploads, schema profiling, and ingestion errors.",
    categories: ["dataset_uploaded", "dataset_processed", "dataset_failed"],
  },
  {
    title: "Data Cleaning & Quality",
    description: "Cleaning operations and data quality score assessments.",
    categories: ["cleaning_completed", "quality_completed"],
  },
  {
    title: "Pipeline Executions",
    description: "Visual workflow execution completions and failures.",
    categories: ["pipeline_completed", "pipeline_failed"],
  },
  {
    title: "Predictive Analytics (ML)",
    description: "Model training job completions and training errors.",
    categories: ["ml_completed", "ml_failed"],
  },
  {
    title: "Reports & Workspace Events",
    description: "Generated reports, workspace membership, and account security alerts.",
    categories: ["report_generated", "workspace_event"],
  },
];

export function NotificationSettingsPage() {
  const queryClient = useQueryClient();
  const { data: prefs, isLoading } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: notificationService.getPreferences,
  });

  const [localPrefs, setLocalPrefs] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefs) {
      setLocalPrefs(prefs);
    }
  }, [prefs]);

  const toggleCategory = (category: NotificationCategory) => {
    setMessage(null);
    setError(null);
    setLocalPrefs((prev) => ({
      ...prev,
      [category]: prev[category] === false,
    }));
  };

  const handleSave = async () => {
    setMessage(null);
    setError(null);
    setIsSaving(true);
    try {
      const updated = await notificationService.updatePreferences(localPrefs);
      setLocalPrefs(updated);
      await queryClient.invalidateQueries({
        queryKey: ["notification-preferences"],
      });
      setMessage("Notification preferences saved.");
    } catch {
      setError("Failed to save notification preferences.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="nexora-glass rounded-[22px] p-8 shadow-sm">
        <GlobalLoader mode="section" message="Loading notification preferences..." />
      </div>
    );
  }

  return (
    <div className="nexora-glass rounded-[22px] p-6 shadow-sm space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">
          Notification Settings
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Choose which in-app notifications NEXORA generates for your account. Preferences are enforced directly by the notification service.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {NOTIFICATION_GROUPS.map((group) => (
          <div
            key={group.title}
            className="rounded-lg border border-white/10 p-4 space-y-3"
          >
            <div>
              <h3 className="text-sm font-semibold text-white">
                {group.title}
              </h3>
              <p className="text-xs text-slate-400">{group.description}</p>
            </div>
            <div className="divide-y divide-white/[0.08]">
              {group.categories.map((cat) => {
                const enabled = localPrefs[cat] !== false;
                return (
                  <label
                    key={cat}
                    className="flex items-center justify-between gap-4 py-2.5 cursor-pointer"
                  >
                    <span className="text-sm text-slate-200">
                      {NOTIFICATION_CATEGORY_LABELS[cat]}
                    </span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleCategory(cat)}
                      className="h-4 w-4 rounded border-white/15 text-emerald-200 focus:ring-emerald-500/40"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div>
        <button
          type="button"
          disabled={isSaving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
        >
          {isSaving && <GlobalLoader mode="inline" size="sm" color="#042F1E" />}
          Save Notification Preferences
        </button>
      </div>
    </div>
  );
}

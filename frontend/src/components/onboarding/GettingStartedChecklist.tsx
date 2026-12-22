import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Card } from "@/components/ui/Card";
import { useOnboarding } from "@/context/OnboardingContext";

export function GettingStartedChecklist() {
  const {
    checklist,
    completedCount,
    totalCount,
    progress,
    isLoading,
    setChecklistDismissed,
    startTour,
  } = useOnboarding();
  const [expanded, setExpanded] = useState(true);

  if (isLoading || checklist.length === 0) return null;

  const percent = Math.round((completedCount / Math.max(1, totalCount)) * 100);
  const dismissed = Boolean(progress?.checklist_dismissed);

  if (dismissed) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs">
        <span className="text-slate-300">
          Getting Started Checklist ({completedCount}/{totalCount} completed)
        </span>
        <button
          type="button"
          onClick={() => void setChecklistDismissed(false)}
          className="font-semibold text-emerald-400 hover:underline"
        >
          Reopen Checklist
        </button>
      </div>
    );
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0f766e]/25 bg-emerald-500/15 text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Getting Started Checklist
            </h2>
            <p className="text-xs text-slate-400 tabular-nums">
              {completedCount} of {totalCount} steps completed ({percent}%) —
              tracked automatically from your real workspace activity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startTour("data-workflow", false)}
            className="rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15"
          >
            Workflow Tour
          </button>
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            aria-label={expanded ? "Collapse checklist" : "Expand checklist"}
            className="rounded-lg border border-white/10 bg-white/[0.055] p-1.5 text-slate-300 hover:text-white"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void setChecklistDismissed(true)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Hide
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.10]">
        <div
          className="h-full rounded-full bg-[#0f766e] transition-[width] duration-300 ease-[var(--ease-move)]"
          style={{ width: `${percent}%` }}
        />
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {checklist.map((item) => (
            <Link
              key={item.id}
              to={item.route}
              className={`group flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                item.completed
                  ? "border-[#0f766e]/25 bg-emerald-500/15"
                  : "border-white/10 bg-white/[0.055] hover:border-emerald-400/40"
              }`}
            >
              {item.completed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      item.completed ? "text-emerald-200" : "text-white"
                    }`}
                  >
                    {item.title}
                  </span>
                  {item.optional && !item.completed && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">
                      Optional
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0f766e]" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

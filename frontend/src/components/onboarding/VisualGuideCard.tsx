import { CheckCircle2, Image as ImageIcon } from "lucide-react";

import type { AcademyVisualGuide } from "@/data/academyData";

interface VisualGuideCardProps {
  guide: AcademyVisualGuide;
}

export function VisualGuideCard({ guide }: VisualGuideCardProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">{guide.caption}</h3>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-slate-400">
          Asset: {guide.screenshotAssetRequired}
        </span>
      </div>

      {/* Labeled UI Anatomy Callouts */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {guide.uiCallouts.map((callout, idx) => (
          <div
            key={callout.label}
            className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[10px] font-bold text-white">
                {idx + 1}
              </span>
              <span className="text-xs font-semibold text-white">
                {callout.label}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              {callout.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-[#0f766e]/25 bg-emerald-500/15 p-3 text-xs text-emerald-200">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          <strong className="font-semibold">Expected Outcome: </strong>
          {guide.expectedOutcome}
        </span>
      </div>
    </div>
  );
}

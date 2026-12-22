import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Database,
  GitBranch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";

import { BrandLogo } from "@/components/ui/BrandLogo";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useOnboarding } from "@/context/OnboardingContext";

const HIGHLIGHTS = [
  {
    icon: Database,
    title: "Datasets & Quality",
    desc: "Upload CSV/Excel files, inspect schemas, and score 5 quality dimensions.",
  },
  {
    icon: Sparkles,
    title: "Cleaning & EDA",
    desc: "Apply 12 Pandas/NumPy transforms and compute statistics & correlations.",
  },
  {
    icon: GitBranch,
    title: "Visual Pipelines",
    desc: "Connect 8 validated DAG nodes for repeatable background execution.",
  },
  {
    icon: BrainCircuit,
    title: "Predictive ML & BI",
    desc: "Train Scikit-learn models, build charts, and export PDF/Excel reports.",
  },
];

export function WelcomeOnboardingModal() {
  const { shouldShowWelcome, completeWelcomeAndStartTour, skipWelcome } =
    useOnboarding();
  const [busy, setBusy] = useState<"tour" | "skip" | null>(null);

  if (!shouldShowWelcome) return null;

  const handleStartTour = async () => {
    setBusy("tour");
    try {
      await completeWelcomeAndStartTour();
    } finally {
      setBusy(null);
    }
  };

  const handleSkip = async () => {
    setBusy("skip");
    try {
      await skipWelcome();
    } finally {
      setBusy(null);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-onboarding-title"
      className="nexora-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 px-4 py-6 backdrop-blur-md"
    >
      <div
        style={{
          backdropFilter: "blur(36px) saturate(175%)",
          WebkitBackdropFilter: "blur(36px) saturate(175%)",
        }}
        className="nexora-modal-panel w-full max-w-2xl rounded-[26px] border border-emerald-300/25 bg-[radial-gradient(115%_80%_at_0%_0%,rgba(16,185,129,0.28),transparent_56%),linear-gradient(155deg,rgba(6,59,45,0.95)_0%,rgba(8,25,21,0.96)_58%,rgba(7,17,21,0.97)_100%)] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_28px_80px_-16px_rgba(0,0,0,0.85)] sm:p-8"
      >
        <div className="flex items-center gap-3">
          <BrandLogo to={null} size="md" />
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-100">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            Workspace Ready
          </span>
        </div>

        <h1
          id="welcome-onboarding-title"
          className="mt-6 text-2xl font-semibold leading-[1.12] tracking-[-0.025em] text-white sm:text-3xl"
        >
          Welcome to NEXORA — Transform Raw Data into Actionable Intelligence.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-emerald-50/75">
          Your workspace brings together dataset ingestion, data quality scoring,
          cleaning, exploratory analysis, visual pipelines, predictive machine
          learning, and reporting in one unified platform.
        </p>

        {/* Product Overview Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-emerald-200/15 bg-white/[0.05] p-4 transition-colors hover:border-emerald-300/30 hover:bg-white/[0.08]"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <Icon className="h-4 w-4" />
                  {item.title}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/70">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Mini Workflow Bar */}
        <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200/15 bg-white/[0.045] px-4 py-3 text-xs text-emerald-50/75">
          <BarChart3 className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>
            You can take a quick 1-minute guided tour now or launch module tours
            and the <strong className="text-white">NEXORA Academy</strong>{" "}
            anytime from the <strong className="text-white">?</strong> Help menu.
          </span>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleSkip}
            className="sq-btn inline-flex items-center justify-center rounded-full border border-emerald-200/25 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-emerald-50 transition-colors hover:bg-white/[0.12] hover:text-white disabled:opacity-60"
          >
            {busy === "skip" ? (
              <GlobalLoader mode="inline" size="sm" message="Opening..." />
            ) : (
              "Explore on My Own"
            )}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleStartTour}
            className="sq-btn inline-flex items-center justify-center gap-2 rounded-full bg-[#10B981] px-6 py-2.5 text-sm font-semibold text-[#032218] shadow-[0_8px_22px_-6px_rgba(16,185,129,0.55)] transition-colors hover:bg-[#34D399] disabled:opacity-60"
          >
            {busy === "tour" ? (
              <GlobalLoader
                mode="inline"
                size="sm"
                color="#032218"
                message="Starting..."
              />
            ) : (
              <>
                Start Guided Tour
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

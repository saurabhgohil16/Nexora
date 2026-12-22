import { Check, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";

import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import { ScrollReveal } from "@/components/ui/ScrollReveal";

const nexoraBenefits = [
  "Unified Dataset Management & 12-Op Cleaning Studio",
  "Reproducible 5-Dimension Data Quality Scoring",
  "Interactive EDA & 7-Type Visualization Studio",
  "Visual 8-Node DAG Pipeline Builder with Execution Logs",
  "Leak-Free Scikit-learn Regression & Classification",
];

const legacyDrawbacks = [
  "Disconnected ingestion & ad-hoc cleaning scripts",
  "Manual, error-prone CSV fixes without version history",
  "No standardized data quality scoring",
  "Slow handoffs between analysts & ML workflows",
  "Multiple separate tools with fragmented permissions",
];

export function ComparisonPricingSection() {
  return (
    <section id="plans" className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal variant="heading" className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            BENEFITS
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Most tools handle one step.
            <br />
            NEXORA unifies the workflow.
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ScrollReveal variant="card" delay={0}>
            <div className="h-full rounded-2xl border border-[#0f766e]/40 bg-white/[0.04] p-7">
            <div className="flex items-center gap-2.5 text-lg font-bold text-white">
              <Sparkles className="h-5 w-5 text-emerald-400" />
              NEXORA Platform
            </div>
            <ul className="mt-6 space-y-3.5">
              {nexoraBenefits.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-sm text-slate-200"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            </div>
          </ScrollReveal>

          <ScrollReveal variant="card" delay={100}>
            <div className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7">
            <div className="text-lg font-bold text-slate-300">
              Fragmented Legacy Tools
            </div>
            <ul className="mt-6 space-y-3.5">
              {legacyDrawbacks.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-sm text-slate-400"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.10] text-slate-400">
                    <X className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            </div>
          </ScrollReveal>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <ExpandableAuthTrigger
            layoutId="pricing-get-started-screen"
            defaultMode="sign-up"
            triggerRadius="9999px"
          >
            <ArrowFillButton btnText="Get Started Free" to="/register" />
          </ExpandableAuthTrigger>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-emerald-400/40 hover:text-white"
          >
            View Plans &amp; Limits
          </Link>
        </div>
      </div>
    </section>
  );
}

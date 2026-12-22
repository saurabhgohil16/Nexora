import { CheckCircle2, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import { ScrollReveal } from "@/components/ui/ScrollReveal";

export function QualitySpotlightSection() {
  const [checked, setChecked] = useState(false);

  return (
    <section id="quality" className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal variant="heading" className="text-center">
          <h2 className="text-2xl font-bold leading-snug text-white sm:text-3xl">
            Validate completeness, uniqueness, and schema integrity before
            downstream models train.
          </h2>
        </ScrollReveal>
      </div>

      {/* Split Quality Check Row */}
      <div className="mx-auto mt-10 max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-2xl font-bold leading-snug text-white sm:text-3xl">
              Catch schema drift and data anomalies before they reach
              production BI.
            </h3>
            <div className="mt-6">
              <ExpandableAuthTrigger
                layoutId="quality-get-started-screen"
                defaultMode="sign-up"
                triggerRadius="9999px"
              >
                <ArrowFillButton btnText="Get Started" to="/register" />
              </ExpandableAuthTrigger>
            </div>
          </div>

          <div className="rounded-2xl border border-[#0f766e]/25 bg-white/[0.04] p-1.5 shadow-xl lg:col-span-7">
            <div className="rounded-xl bg-white/[0.055] p-6">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white">
                  Sample Rule: Null &amp; Schema Integrity
                </h4>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
                Validate that personally identifiable fields are masked and
                primary keys contain zero null values prior to warehouse sync.
              </p>

              <div className="mt-5 rounded-lg border border-white/10 bg-[#0C1322] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-mono text-slate-300">
                    {checked ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-[#b45309]" />
                    )}
                    {checked
                      ? "142,840 rows passed • 0 schema violations"
                      : "Pending validation on customer_events.parquet"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChecked((prev) => !prev)}
                    className="sq-btn rounded-full bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#032218] shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(16,185,129,0.5)] transition-colors hover:bg-[#34D399]"
                  >
                    {checked ? "Reset" : "Run Check"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

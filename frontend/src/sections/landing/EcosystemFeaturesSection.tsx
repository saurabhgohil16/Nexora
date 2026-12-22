import {
  BarChart3,
  GitMerge,
  Sparkles,
  UploadCloud,
} from "lucide-react";

export function EcosystemFeaturesSection() {
  return (
    <section id="ecosystem" className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="py-6 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            END-TO-END WORKSPACE
          </span>
          <h2 className="mx-auto mt-2 max-w-xl text-2xl font-bold leading-snug text-white sm:text-3xl">
            Everything you need to engineer data,{" "}
            <span className="text-slate-400">in one cohesive platform.</span>
          </h2>
        </div>

        {/* 4 Alternating Feature Rows */}
        <div className="mt-14 space-y-20">
          {/* 1. Mockup Left / Text Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#0f766e]/25 bg-white/[0.04] p-5 lg:col-span-6">
              <div className="rounded-xl border border-white/10 bg-white/[0.055] p-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 text-xs text-slate-300">
                  <span className="font-semibold text-white">
                    Visualization Studio
                  </span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                    Interactive BI
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-6 items-end gap-2 h-28 px-2">
                  {[42, 68, 55, 92, 74, 86].map((h, i) => (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`rounded-t-md ${
                        i === 3
                          ? "bg-gradient-to-t from-emerald-600 to-emerald-400"
                          : "bg-white/[0.06]"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 lg:pl-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <BarChart3 className="h-4 w-4" />
                Interactive Visualization Studio
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Explore distributions, drill into anomalies, and publish live
                Business Intelligence dashboards.
              </h3>
            </div>
          </div>

          {/* 2. Text Left / Mockup Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="order-2 lg:order-1 lg:col-span-6 lg:pr-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                <GitMerge className="h-4 w-4" />
                Data Pipeline Builder
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Orchestrate repeatable ingestion, cleaning, and feature
                engineering pipelines with full lineage.
              </h3>
            </div>

            <div className="order-1 rounded-2xl border border-blue-500/30 bg-white/[0.04] p-5 lg:order-2 lg:col-span-6">
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.055] p-4 font-mono text-xs">
                <div className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-slate-200">
                  <span>01. ingest_raw_orders.parquet</span>
                  <span className="text-emerald-400">OK</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-slate-200">
                  <span>02. clean_nulls_and_dedupe</span>
                  <span className="text-emerald-400">OK</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-slate-200">
                  <span>03. publish_bi_revenue_mart</span>
                  <span className="text-blue-400">SYNCED</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Mockup Left / Text Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="rounded-2xl border border-violet-500/30 bg-white/[0.04] p-5 lg:col-span-6">
              <div className="rounded-xl border border-dashed border-violet-400/40 bg-white/[0.055] p-6 text-center">
                <UploadCloud className="mx-auto h-8 w-8 text-violet-400" />
                <p className="mt-2 text-xs font-semibold text-white">
                  Drop CSV, Parquet, or JSON datasets
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Instant schema detection &amp; quality scoring
                </p>
                <span className="sq-btn mt-4 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#10B981] px-5 py-2 text-xs font-semibold text-[#032218] shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_6px_20px_-6px_rgba(16,185,129,0.55)] transition-colors hover:bg-[#34D399]">
                  Upload Dataset
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 lg:pl-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400">
                <UploadCloud className="h-4 w-4" />
                Dataset Upload &amp; Quality Audit
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Get instant schema audits, missing-value diagnostics, and
                cleaning recommendations on upload.
              </h3>
            </div>
          </div>

          {/* 4. Text Left / Mockup Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="order-2 lg:order-1 lg:col-span-6 lg:pr-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <Sparkles className="h-4 w-4" />
                Predictive Analytics &amp; ML
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Train, evaluate, and deploy Scikit-learn predictive models
                directly on curated datasets.
              </h3>
            </div>

            <div className="order-1 rounded-2xl border border-[#0f766e]/25 bg-white/[0.04] p-5 lg:order-2 lg:col-span-6">
              <div className="rounded-xl border border-white/10 bg-white/[0.055] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    NEXORA Predictive Engine
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-200 tabular-nums">
                    R² 0.94
                  </span>
                </div>
                <p className="mt-3 rounded-lg bg-white/[0.04] p-3 text-xs text-slate-300">
                  Forecasted Q4 churn risk dropped 14.2% after cleaning
                  duplicate billing records.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

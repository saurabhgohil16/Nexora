import { ArrowRight, BarChart3, Database, ShieldCheck, Wand2 } from "lucide-react";
import { Link } from "react-router-dom";

import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SlitRiseText } from "@/components/ui/SlitRiseText";

const modules = [
  {
    title: "DATASET MANAGEMENT",
    subtitle: "Validated Ingestion & Versioning",
    icon: Database,
    tags: ["CSV / XLSX / XLS", "Schema Inference", "Versioned"],
    meta: "Paginated previews • Original file preservation",
    docSlug: "dataset-management",
  },
  {
    title: "DATA CLEANING STUDIO",
    subtitle: "12 Deterministic Transformations",
    icon: Wand2,
    tags: ["Imputation", "Deduplication", "Type Casting"],
    meta: "Before/after preview • One-click restore",
    docSlug: "data-cleaning",
  },
  {
    title: "DATA QUALITY ENGINE",
    subtitle: "5-Dimension Quality Scoring",
    icon: ShieldCheck,
    tags: ["Completeness", "Uniqueness", "Validity"],
    meta: "Outlier detection • Actionable recommendations",
    docSlug: "data-quality",
  },
  {
    title: "EXPLORATORY DATA ANALYSIS",
    subtitle: "Automated Statistical Profiling",
    icon: BarChart3,
    tags: ["Correlations", "Histograms", "Quartiles"],
    meta: "Pearson & Spearman • Missing-value profiles",
    docSlug: "eda-guide",
  },
];

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal variant="heading">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                CORE CAPABILITIES
              </span>
              <SlitRiseText
                as="h2"
                text={"Build with Our Integrated\nAnalytics Suite"}
                splitBy="words"
                staggerDuration={0.045}
                className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl"
              />
            </div>

            <Link
              to="/docs"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-400/40 hover:text-white"
            >
              Read Documentation
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <ScrollReveal key={mod.title} variant="card" delay={idx * 75} className="flex">
                <Link
                  to={`/docs/${mod.docSlug}`}
                  className="group flex w-full flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors hover:border-emerald-400/40"
                >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#0f766e]/25 bg-emerald-500/15 text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-5 text-[11px] font-bold tracking-widest text-emerald-400">
                    {mod.title}
                  </p>
                  <h3 className="mt-1 text-base font-bold text-white group-hover:text-emerald-200 transition-colors">
                    {mod.subtitle}
                  </h3>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {mod.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-white/10 bg-white/[0.055] px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
                  <span>{mod.meta}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-400 transition-transform group-hover:translate-x-0.5" />
                </div>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

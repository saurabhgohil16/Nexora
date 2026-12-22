import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Database,
  FileText,
  GitBranch,
  LineChart,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

export interface EcosystemModule {
  id: string;
  label: string;
  category: string;
  icon: LucideIcon;
  summary: string;
  highlights: string[];
  docsTo: string;
}

const ECOSYSTEM_MODULES: EcosystemModule[] = [
  {
    id: "data-management",
    label: "Data Management",
    category: "Foundation",
    icon: Database,
    summary:
      "Validated ingestion for CSV, XLSX, XLS, JSON, and JSONL datasets with schema inference, paginated previews, and immutable version tracking.",
    highlights: ["Original file preservation", "Automatic type inference", "Version snapshots"],
    docsTo: "/docs/dataset-management",
  },
  {
    id: "cleaning-studio",
    label: "Cleaning Studio",
    category: "Preparation",
    icon: Sparkles,
    summary:
      "Deterministic Pandas and NumPy transformations covering missing values, duplicates, outlier handling, text standardization, encoding, and AST-safe formulas.",
    highlights: ["Before/after preview", "Reusable recipes", "Atomic rollback on error"],
    docsTo: "/docs/data-cleaning",
  },
  {
    id: "data-quality",
    label: "Data Quality",
    category: "Governance",
    icon: ShieldCheck,
    summary:
      "Transparent quality evaluation across completeness, uniqueness, validity, consistency, and type correctness — backed by declarative rule checks.",
    highlights: ["Weighted score breakdown", "Failing row indices", "Before/after deltas"],
    docsTo: "/docs/data-quality",
  },
  {
    id: "eda",
    label: "EDA Explorer",
    category: "Discovery",
    icon: BarChart3,
    summary:
      "Automated statistical profiling with descriptive metrics, percentiles, skewness, kurtosis, correlation matrices, and metric-backed insights.",
    highlights: ["Pearson & Spearman matrices", "Multicollinearity alerts", "Class imbalance flags"],
    docsTo: "/docs/eda-guide",
  },
  {
    id: "visualization",
    label: "Visualization Studio",
    category: "Presentation",
    icon: LineChart,
    summary:
      "Reusable chart engine supporting bar, line, area, pie, donut, scatter, histogram, box plot, stacked bar, and correlation heatmaps.",
    highlights: ["Column compatibility checks", "Explicit sampling metadata", "Saved configurations"],
    docsTo: "/docs/visualizations",
  },
  {
    id: "pipeline-builder",
    label: "Pipeline Builder",
    category: "Orchestration",
    icon: GitBranch,
    summary:
      "Visual directed acyclic graph (DAG) editor with cycle detection, topological ordering, structured execution logs, and retry recovery.",
    highlights: ["8 validated node types", "Node-level telemetry", "Background Celery runs"],
    docsTo: "/docs/pipeline-builder",
  },
  {
    id: "ml-studio",
    label: "ML Studio",
    category: "Intelligence",
    icon: BrainCircuit,
    summary:
      "Reproducible Scikit-learn workflows for regression, classification, and K-Means clustering with strict train/test isolation and signed artifacts.",
    highlights: ["Leak-free preprocessing", "Feature importance", "HMAC-signed models"],
    docsTo: "/docs/predictive-ml",
  },
  {
    id: "reporting",
    label: "Reporting & Insights",
    category: "Delivery",
    icon: FileText,
    summary:
      "Exportable analytical outputs compiled directly from stored quality, EDA, pipeline, and model evaluation records.",
    highlights: ["Branded PDF reports", "Multi-sheet Excel", "Structured CSV summaries"],
    docsTo: "/docs/reports",
  },
];

/**
 * Interactive Product Ecosystem explorer presenting how NEXORA's 8 core
 * modules relate conceptually (complements Documentation without duplicating
 * step-by-step operational guides).
 */
export function EcosystemExplorer() {
  const [activeId, setActiveId] = useState<string>(ECOSYSTEM_MODULES[0].id);
  const reduce = useReducedMotion();
  const active =
    ECOSYSTEM_MODULES.find((m) => m.id === activeId) ?? ECOSYSTEM_MODULES[0];
  const ActiveIcon = active.icon;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
      {/* Left Interactive Module Selector */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-7 lg:grid-cols-2">
        {ECOSYSTEM_MODULES.map((mod) => {
          const Icon = mod.icon;
          const isActive = mod.id === active.id;
          return (
            <motion.button
              key={mod.id}
              type="button"
              data-motion-managed="true"
              onClick={() => setActiveId(mod.id)}
              whileHover={reduce ? undefined : { y: -2, scale: 1.01 }}
              whileTap={reduce ? undefined : { scaleX: 1.02, scaleY: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className={`relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border p-4 text-left transition-colors ${
                isActive
                  ? "border-emerald-400/50 text-white"
                  : "border-white/10 bg-white/[0.035] text-slate-300 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="about-ecosystem-active"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_120%_at_0%_0%,rgba(16,185,129,0.28),transparent_65%),rgba(16,185,129,0.08)]"
                />
              )}
              <div
                className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  isActive
                    ? "bg-[#10B981] text-[#032218]"
                    : "bg-white/[0.06] text-emerald-300"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="relative z-10 min-w-0">
                <p className="truncate text-sm font-semibold">{mod.label}</p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {mod.category}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Right Detail Panel */}
      <div className="flex lg:col-span-5">
        <div className="nexora-glass-thick relative flex w-full flex-col justify-between rounded-[24px] p-6 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.id}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-full flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-300">
                    {active.category}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                    <ActiveIcon className="h-5 w-5" />
                  </div>
                </div>

                <h3 className="mt-4 text-2xl font-semibold tracking-tight text-white">
                  {active.label}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  {active.summary}
                </p>

                <ul className="mt-6 space-y-2 border-t border-white/10 pt-5">
                  {active.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex items-center gap-2.5 text-xs font-medium text-slate-200"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  to={active.docsTo}
                  className="group inline-flex items-center gap-2 text-sm font-semibold text-emerald-300 transition-colors hover:text-emerald-200"
                >
                  Explore module reference
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

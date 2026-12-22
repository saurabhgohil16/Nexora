"use client";

import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  BarChart3,
  BrainCircuit,
  Building2,
  Database,
  GitBranch,
  LineChart,
  ShieldCheck,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { useId, useRef } from "react";

import { cn } from "@/utils/cn";

export interface ProcessStep {
  /** Shown in the badge; defaults to the step's position. */
  number?: number | string;
  title: string;
  description: string;
  icon?: LucideIcon;
}

export interface ConnectedStepsProcessProps {
  title?: string;
  subtitle?: string;
  steps?: ProcessStep[];
  className?: string;
}

export const DEFAULT_NEXORA_STEPS: ProcessStep[] = [
  {
    title: "Create your workspace",
    description:
      "Sign up and organize teams, datasets, pipelines, and role-based permissions in isolated workspaces.",
    icon: Building2,
  },
  {
    title: "Upload your dataset",
    description:
      "Import CSV, XLSX, or XLS files with automatic schema inference, validation, and original file preservation.",
    icon: Database,
  },
  {
    title: "Assess data quality",
    description:
      "Score completeness, uniqueness, validity, consistency, and type correctness with actionable outlier checks.",
    icon: ShieldCheck,
  },
  {
    title: "Clean & version",
    description:
      "Apply 12 deterministic Pandas transformations with before/after previews and one-click version restore.",
    icon: Wand2,
  },
  {
    title: "Explore with EDA",
    description:
      "Compute mean, median, IQR, missing-value profiles, histograms, and Pearson/Spearman correlation matrices.",
    icon: BarChart3,
  },
  {
    title: "Visualize insights",
    description:
      "Build interactive Recharts bar, line, area, scatter, pie, and heatmap views with validated column mappings.",
    icon: LineChart,
  },
  {
    title: "Automate pipelines",
    description:
      "Connect 8 executable DAG nodes in the visual Pipeline Builder with cycle checks, logs, and retry recovery.",
    icon: GitBranch,
  },
  {
    title: "Train ML & export",
    description:
      "Train leak-free Scikit-learn models, run predictions, and export branded PDF, Excel, or CSV reports.",
    icon: BrainCircuit,
  },
];

/**
 * Vertical top-to-bottom alternating snake timeline:
 * - Desktop (md+): centered animated emerald spine with cards alternating left & right.
 * - Mobile: clean left-aligned vertical rail connecting every step sequentially.
 */
export function ConnectedStepsProcess({
  title = "How NEXORA works",
  subtitle = "Follow the complete end-to-end workflow from raw file upload to automated pipelines, predictive models, and executive reports.",
  steps = DEFAULT_NEXORA_STEPS,
  className,
}: ConnectedStepsProcessProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const headingId = useId();
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ["start 65%", "end 65%"],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 30,
    mass: 0.4,
  });
  const progress = reduce ? scrollYProgress : smooth;
  const glowOpacity = useTransform(progress, [0, 0.04, 1], [0, 1, 1]);

  return (
    <section
      aria-labelledby={headingId}
      className={cn("w-full px-4 py-14 text-slate-100 sm:px-6 lg:px-8", className)}
    >
      <div className="mx-auto max-w-5xl">
        <header className="mx-auto max-w-2xl text-center">
          <h2
            id={headingId}
            className="text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-3 text-sm leading-relaxed text-slate-400 text-pretty sm:text-base">
              {subtitle}
            </p>
          )}
        </header>

        <div className="relative mt-14">
          {/* Static subtle track (left on mobile, dead-center on desktop) */}
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-6 top-6 w-px -translate-x-1/2 bg-white/12 md:left-1/2"
          />

          {/* Scroll-linked glowing emerald beam with leading orb tip */}
          <motion.span
            aria-hidden="true"
            style={{ scaleY: progress, opacity: glowOpacity }}
            className="absolute bottom-6 left-6 top-6 w-[3px] -translate-x-1/2 origin-top rounded-full bg-gradient-to-b from-emerald-400/0 via-teal-400 to-emerald-300 md:left-1/2"
          >
            <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-emerald-300 shadow-[0_0_16px_5px_rgba(52,211,153,0.55)]" />
          </motion.span>

          <ol ref={listRef} className="relative space-y-8 md:space-y-10">
            {steps.map((step, i) => {
              const Icon = step.icon;
              const isLeft = i % 2 === 0;
              const badgeLabel = step.number ?? String(i + 1).padStart(2, "0");

              return (
                <li
                  key={step.title}
                  className="group relative grid grid-cols-[48px_1fr] items-center gap-4 md:grid-cols-2 md:gap-0"
                >
                  {/* Numbered node pinned strictly to the spine */}
                  <motion.div
                    initial={reduce ? false : { scale: 0.7, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{
                      duration: 0.35,
                      delay: reduce ? 0 : Math.min(i, 4) * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative z-10 col-start-1 grid h-12 w-12 shrink-0 place-items-center rounded-full border border-emerald-400/35 bg-[#0c1216] text-sm font-semibold text-emerald-200 ring-4 ring-[#0c1216] transition-colors duration-200 group-hover:border-emerald-400 group-hover:bg-[#10B981] group-hover:text-[#032218] md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2"
                  >
                    <span aria-hidden="true">{badgeLabel}</span>
                  </motion.div>

                  {/* Card alternating left (even index) and right (odd index) on desktop */}
                  <motion.div
                    initial={
                      reduce
                        ? false
                        : { opacity: 0, x: isLeft ? -18 : 18, y: 8 }
                    }
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{
                      duration: 0.48,
                      delay: reduce ? 0 : Math.min(i, 3) * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={cn(
                      "relative col-start-2",
                      isLeft
                        ? "md:col-start-1 md:pr-12"
                        : "md:col-start-2 md:pl-12"
                    )}
                  >
                    {/* Desktop horizontal branch connector from card to spine node */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-1/2 hidden h-px w-6 -translate-y-1/2 bg-emerald-400/35 transition-colors duration-200 group-hover:bg-emerald-400 md:block",
                        isLeft ? "right-6" : "left-6"
                      )}
                    />

                    <div className="nexora-glass rounded-[22px] p-5 text-left transition-colors duration-200 group-hover:border-emerald-400/35 sm:p-6">
                      <div className="flex items-start gap-4">
                        {Icon && (
                          <span className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/20">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base font-semibold tracking-tight text-white">
                            <span className="sr-only">Step {i + 1}: </span>
                            {step.title}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

export default ConnectedStepsProcess;

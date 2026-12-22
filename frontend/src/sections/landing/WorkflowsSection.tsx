import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, CheckCircle2, GitBranch, Layers, Sparkles } from "lucide-react";
import { useState } from "react";
import { SlitRiseText } from "@/components/ui/SlitRiseText";

interface WorkflowPath {
  id: string;
  name: string;
  steps: {
    number: string;
    badge: string;
    badgeColor: "purple" | "emerald" | "blue";
    title: string;
  }[];
}

const workflows: WorkflowPath[] = [
  {
    id: "cleaning",
    name: "Data Ingestion & Cleaning Workflow",
    steps: [
      {
        number: "01",
        badge: "Ingest",
        badgeColor: "purple",
        title: "Dataset Management & Schema Inference",
      },
      {
        number: "02",
        badge: "Validate",
        badgeColor: "emerald",
        title: "Automated Data Quality & Null Detection",
      },
      {
        number: "03",
        badge: "Transform",
        badgeColor: "blue",
        title: "Data Cleaning Studio Normalization",
      },
    ],
  },
  {
    id: "engineering",
    name: "Analytics Engineering Pipeline",
    steps: [
      {
        number: "01",
        badge: "Source",
        badgeColor: "purple",
        title: "Validated CSV, XLSX & XLS Ingestion",
      },
      {
        number: "02",
        badge: "Pipeline",
        badgeColor: "emerald",
        title: "Visual Data Pipeline Builder DAG",
      },
      {
        number: "03",
        badge: "Publish",
        badgeColor: "blue",
        title: "Curated BI & Feature Mart Output",
      },
    ],
  },
  {
    id: "bi",
    name: "Business Intelligence & EDA",
    steps: [
      {
        number: "01",
        badge: "Profile",
        badgeColor: "purple",
        title: "Exploratory Data Analysis Summary",
      },
      {
        number: "02",
        badge: "Visualize",
        badgeColor: "emerald",
        title: "Interactive Visualization Studio Charts",
      },
      {
        number: "03",
        badge: "Share",
        badgeColor: "blue",
        title: "Executive Business Intelligence Views",
      },
    ],
  },
  {
    id: "ml",
    name: "Predictive ML Modeling Path",
    steps: [
      {
        number: "01",
        badge: "Prepare",
        badgeColor: "purple",
        title: "Clean Feature Table Engineering",
      },
      {
        number: "02",
        badge: "Train",
        badgeColor: "emerald",
        title: "Predictive Analytics Model Benchmarking",
      },
      {
        number: "03",
        badge: "Score",
        badgeColor: "blue",
        title: "Batch & Real-Time Inference Scoring",
      },
    ],
  },
];

const badgeStyles = {
  purple: "bg-violet-500/20 text-violet-300 border-violet-500/30",
  emerald: "bg-emerald-500/15 text-emerald-200 border-[#0f766e]/25",
  blue: "bg-blue-500/20 text-blue-300 border-blue-500/30",
};

export function WorkflowsSection() {
  const [selectedId, setSelectedId] = useState(workflows[0].id);
  const active = workflows.find((w) => w.id === selectedId) || workflows[0];
  const reduce = useReducedMotion();

  return (
    <section id="workflows" className="py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
          WORKFLOWS
        </span>
        <SlitRiseText
          as="h2"
          text={"Pick Your Data Workflow.\nSee Exactly Where It Takes You."}
          splitBy="words"
          staggerDuration={0.055}
          className="mt-2 max-w-xl text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl"
        />

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="nexora-glass mt-10 grid grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] lg:grid-cols-12"
        >
          {/* Left selector with sliding layoutId highlight */}
          <div className="flex flex-col justify-between border-b border-white/10 p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div>
              <p className="text-xs text-slate-400">
                Select a workflow below to preview its execution stages.
              </p>

              <div className="mt-6 space-y-2">
                {workflows.map((wf) => {
                  const isActive = wf.id === active.id;
                  return (
                    <motion.button
                      key={wf.id}
                      type="button"
                      whileTap={reduce ? undefined : { scale: 0.97 }}
                      onClick={() => setSelectedId(wf.id)}
                      className={`relative flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-sm font-medium transition-colors ${
                        isActive
                          ? "text-white"
                          : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="nexora-workflow-active"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-xl border border-emerald-400/35 bg-emerald-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                        />
                      )}
                      <span className="relative z-10">{wf.name}</span>
                      <AnimatePresence>
                        {isActive && (
                          <motion.span
                            initial={reduce ? false : { scale: 0, rotate: -45 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={reduce ? { opacity: 0 } : { scale: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 26,
                            }}
                            className="relative z-10 shrink-0"
                          >
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <a
              href="#capabilities"
              className="group mt-8 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-200"
            >
              Explore All Capabilities
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </a>
          </div>

          {/* Right animated stepped execution cards */}
          <div className="relative bg-white/[0.03] p-6 sm:p-10 lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="relative space-y-6"
              >
                {active.steps.map((step, idx) => (
                  <motion.div
                    key={step.number}
                    initial={
                      reduce ? false : { opacity: 0, x: 26, y: 12 }
                    }
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{
                      duration: 0.48,
                      delay: reduce ? 0 : idx * 0.11,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`relative flex items-start gap-4 ${
                      idx === 1 ? "sm:ml-10" : idx === 2 ? "sm:ml-20" : ""
                    }`}
                  >
                    {/* Diagonal connector line linking 01 -> 02 -> 03 */}
                    {idx < active.steps.length - 1 && (
                      <motion.span
                        aria-hidden="true"
                        initial={reduce ? false : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{
                          duration: 0.4,
                          delay: reduce ? 0 : idx * 0.11 + 0.2,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="pointer-events-none absolute left-[17px] top-8 h-[calc(100%+1rem)] w-px origin-top bg-gradient-to-b from-emerald-400/50 to-white/10"
                      />
                    )}

                    <motion.span
                      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 24,
                        delay: reduce ? 0 : idx * 0.11 + 0.05,
                      }}
                      className={`relative z-10 mt-1 inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md border text-xs font-bold tabular-nums ${
                        badgeStyles[step.badgeColor]
                      }`}
                    >
                      {step.number}
                    </motion.span>

                    <motion.div
                      whileHover={
                        reduce
                          ? undefined
                          : { y: -3, borderColor: "rgba(52,211,153,0.4)" }
                      }
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 26,
                      }}
                      className="flex-1 rounded-xl border border-white/10 bg-white/[0.045] p-4 shadow-sm backdrop-blur-sm"
                    >
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          badgeStyles[step.badgeColor]
                        }`}
                      >
                        {idx === 0 ? (
                          <Layers className="h-3 w-3" />
                        ) : idx === 1 ? (
                          <GitBranch className="h-3 w-3" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        {step.badge}
                      </span>
                      <h3 className="mt-2 text-sm font-semibold text-white">
                        {step.title}
                      </h3>
                    </motion.div>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

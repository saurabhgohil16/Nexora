import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Lock,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

import { EcosystemExplorer } from "@/components/about/EcosystemExplorer";
import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import {
  GradientGlowFaq,
  type GradientFaqItem,
} from "@/components/ui/gradient-glow-faq";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SlitRiseText } from "@/components/ui/SlitRiseText";
import { LandingLayout } from "@/layouts/LandingLayout";

const PROBLEMS = [
  {
    num: "01",
    title: "Disorganized and inconsistent datasets",
    desc: "Raw exports arrive with mixed encodings, missing fields, duplicate records, and unpredictable column types.",
  },
  {
    num: "02",
    title: "Repetitive manual data preparation",
    desc: "Teams rewrite the same cleaning scripts across spreadsheets and notebooks before any real analysis can begin.",
  },
  {
    num: "03",
    title: "Disconnected analytics tools",
    desc: "Ingestion, quality auditing, charting, and modeling live in separate tools, creating fragile manual handoffs.",
  },
  {
    num: "04",
    title: "Time-consuming validation",
    desc: "Without transparent checks, subtle schema drift and outliers quietly corrupt downstream reports.",
  },
  {
    num: "05",
    title: "Difficulty extracting meaningful insights",
    desc: "Raw tables hide correlations, skewed distributions, and class imbalances until properly profiled.",
  },
  {
    num: "06",
    title: "Complex multi-platform workflows",
    desc: "Tracking which version of a dataset fed which chart or model becomes nearly impossible across silos.",
  },
];

const PHILOSOPHY = [
  {
    title: "Accuracy over assumptions",
    desc: "Every metric, statistic, and model score is computed directly from real data.",
  },
  {
    title: "Transparency over black boxes",
    desc: "Quality weights, transformation histories, and validation failures are always inspectable.",
  },
  {
    title: "Automation with control",
    desc: "Automated profiling and pipelines pair with explicit previews and reversible snapshots.",
  },
  {
    title: "Reproducibility",
    desc: "Seeded ML splits, versioned datasets, and structured logs make results repeatable.",
  },
  {
    title: "Scalable architecture",
    desc: "Layered services and Redis/Celery workers decouple heavy processing from responsive UI.",
  },
  {
    title: "Responsible data handling",
    desc: "Original uploads are preserved untouched inside permission-scoped workspaces.",
  },
];

const TECH_STACK = [
  { name: "React", role: "Interactive UI & component architecture", group: "Frontend" },
  { name: "TypeScript", role: "End-to-end static typing across views & APIs", group: "Frontend" },
  { name: "Tailwind CSS", role: "Design-token styling and responsive layouts", group: "Frontend" },
  { name: "Recharts & React Flow", role: "Analytical charting and visual DAG editing", group: "Frontend" },
  { name: "Python", role: "Core analytics, pipeline, and ML runtime", group: "Backend" },
  { name: "FastAPI", role: "Async REST API with Pydantic v2 validation", group: "Backend" },
  { name: "PostgreSQL", role: "Relational metadata, lineage, and workspaces", group: "Data" },
  { name: "SQLAlchemy & Alembic", role: "ORM modeling and versioned schema migrations", group: "Data" },
  { name: "Pandas & NumPy", role: "Ingestion, cleaning, quality, and EDA engines", group: "Analytics" },
  { name: "Scikit-learn", role: "Leak-free ML training, metrics, and clustering", group: "Analytics" },
  { name: "Redis & Celery", role: "Task queuing and asynchronous background jobs", group: "Infra" },
  { name: "Docker", role: "Reproducible PostgreSQL & Redis service runtime", group: "Infra" },
];

const SECURITY_ITEMS = [
  {
    title: "Workspace-level access isolation",
    status: "Implemented",
    desc: "Every dataset, pipeline, report, and model request is authorized against workspace membership and role.",
  },
  {
    title: "Authentication & session management",
    status: "Implemented",
    desc: "Hashed password storage, JWT access tokens, and revocable refresh sessions protect user accounts.",
  },
  {
    title: "Original dataset preservation",
    status: "Implemented",
    desc: "Uploaded source files are never overwritten; transformations write new versioned outputs.",
  },
  {
    title: "Validated file & formula handling",
    status: "Implemented",
    desc: "Upload size caps, magic-byte signature verification, and AST-restricted formula evaluation guard inputs.",
  },
  {
    title: "Signed ML artifacts",
    status: "Implemented",
    desc: "Serialized Scikit-learn pipelines are verified with HMAC-SHA256 signatures before loading.",
  },
  {
    title: "External SSO / SAML federation",
    status: "Planned",
    desc: "Enterprise identity provider integration is planned for future releases.",
  },
];

const PRINCIPLES = [
  {
    num: "01",
    name: "Precision",
    desc: "Reliable, validated analytical results computed directly from source records.",
  },
  {
    num: "02",
    name: "Clarity",
    desc: "Understandable insights, explicit quality weights, and readable telemetry.",
  },
  {
    num: "03",
    name: "Efficiency",
    desc: "Streamlined workflows that remove repetitive spreadsheet and script handoffs.",
  },
  {
    num: "04",
    name: "Intelligence",
    desc: "Evidence-backed pattern discovery rooted in actual statistical calculations.",
  },
  {
    num: "05",
    name: "Reproducibility",
    desc: "Traceable dataset versions, seeded model splits, and repeatable recipes.",
  },
  {
    num: "06",
    name: "Scalability",
    desc: "Modular architecture engineered to evolve from personal workspaces to teams.",
  },
];

type RoadmapStatus = "Available" | "In development" | "Planned";

const ROADMAP_ITEMS: {
  title: string;
  status: RoadmapStatus;
  desc: string;
}[] = [
  {
    title: "Core Analytics & ML Suite",
    status: "Available",
    desc: "Datasets, Cleaning Studio, Quality scoring, EDA, Visualizations, DAG Pipelines, ML training, and PDF/Excel/CSV reporting.",
  },
  {
    title: "Enhanced Rule & Recipe Engines",
    status: "In development",
    desc: "Expanding frontend controls for declarative validation rules, outlier strategies, derived formulas, and K-Means clustering.",
  },
  {
    title: "Automated Preparation Recommendations",
    status: "Planned",
    desc: "Intelligent suggestions that turn detected quality and distribution anomalies into one-click cleaning sequences.",
  },
  {
    title: "Scheduled Pipeline Automation",
    status: "Planned",
    desc: "Time-based triggers and expanded retry orchestration for recurring analytical workflows.",
  },
  {
    title: "Expanded ML Workflows & Collaboration",
    status: "Planned",
    desc: "Hyperparameter tuning dashboards, richer model comparison views, and deeper multi-user workspace collaboration.",
  },
  {
    title: "Scalable Object Storage & Processing",
    status: "Planned",
    desc: "Pluggable S3-compatible storage backends and distributed processing for very large datasets.",
  },
];

const AUDIENCES = [
  {
    role: "Students & Learners",
    desc: "Practice real data cleaning, EDA, charting, and machine learning inside one guided environment without complex local setup.",
  },
  {
    role: "Data Analysts",
    desc: "Profile incoming files, clean anomalies safely, build interactive charts, and export presentation-ready reports faster.",
  },
  {
    role: "Data Scientists",
    desc: "Run reproducible exploratory analysis, detect multicollinearity, and train leak-free Scikit-learn baselines with tracked metrics.",
  },
  {
    role: "Data Engineers",
    desc: "Chain validated DAG transformations, monitor execution logs, preserve version lineage, and automate repeatable prep jobs.",
  },
  {
    role: "Researchers",
    desc: "Maintain traceable dataset snapshots and transparent statistical summaries suitable for rigorous, repeatable study.",
  },
  {
    role: "Business Teams",
    desc: "Review clean KPI trends, data quality indicators, and executive PDF or Excel summaries from one shared workspace.",
  },
];

const ABOUT_FAQS: GradientFaqItem[] = [
  {
    question: "What is NEXORA?",
    answer:
      "NEXORA is an Intelligent Data Analytics & Engineering Platform that unifies dataset management, data cleaning, quality scoring, exploratory analysis, interactive visualizations, visual pipelines, predictive ML, and reporting inside one workspace.",
  },
  {
    question: "Who can use NEXORA?",
    answer:
      "NEXORA is built for students, data analysts, data scientists, data engineers, researchers, and business teams who want a structured, transparent way to work with tabular datasets.",
  },
  {
    question: "What types of data can it process?",
    answer:
      "NEXORA ingests CSV, XLSX, and XLS datasets in the UI today, with backend engine support extended to JSON and JSONL formats and magic-byte validation on upload.",
  },
  {
    question: "Does NEXORA support machine learning?",
    answer:
      "Yes. ML Studio trains Scikit-learn regression, classification, and clustering models with leak-free train/test splitting, evaluation metrics, feature importance extraction, and HMAC-signed model artifacts.",
  },
  {
    question: "Can I manage multiple workspaces?",
    answer:
      "Yes. You can create and switch between separate workspaces, each with isolated datasets, pipelines, reports, models, and role-based access control.",
  },
  {
    question: "Is NEXORA suitable for beginners?",
    answer:
      "Yes. NEXORA includes guided product tours, contextual help tooltips, the NEXORA Academy, and safe before/after previews so newcomers can learn by doing without losing original data.",
  },
  {
    question: "How is user data handled?",
    answer:
      "Original uploaded files remain untouched inside workspace-isolated storage. Every cleaning transformation produces a new versioned snapshot, and access is enforced on the backend for every request.",
  },
  {
    question: "Where can I learn how to use the platform?",
    answer:
      "Visit the Documentation page (/docs) for complete module guides, architecture details, and step-by-step explanations of how NEXORA works.",
  },
];

function roadmapBadgeStyle(status: RoadmapStatus) {
  if (status === "Available") {
    return "border-emerald-400/35 bg-emerald-500/15 text-emerald-200";
  }
  if (status === "In development") {
    return "border-amber-400/35 bg-amber-500/15 text-amber-200";
  }
  return "border-white/15 bg-white/[0.06] text-slate-300";
}

export function AboutPage() {
  const reduce = useReducedMotion();

  return (
    <LandingLayout>
      {/* SECTION 01 — Editorial Hero */}
      <section className="relative py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
                Transform Raw Data into Actionable Intelligence
              </p>
              <SlitRiseText
                as="h1"
                text="Engineering Better Decisions Through Data."
                splitBy="words"
                staggerDuration={0.045}
                trigger="mount"
                className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl"
              />
              <SlitRiseText
                as="p"
                text="NEXORA brings data preparation, quality management, analytics, visualization, and intelligent modeling together in one unified platform."
                splitBy="words"
                staggerDuration={0.012}
                delay={0.18}
                trigger="mount"
                className="mt-6 max-w-xl text-base leading-relaxed text-slate-300"
              />
              <div className="mt-8 flex flex-col items-stretch gap-3.5 sm:flex-row sm:items-center">
                <ExpandableAuthTrigger
                  layoutId="about-hero-get-started"
                  defaultMode="sign-up"
                  triggerRadius="9999px"
                >
                  <ArrowFillButton btnText="Explore NEXORA" to="/register" />
                </ExpandableAuthTrigger>
                <a
                  href="#ecosystem"
                  className="sq-btn inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-emerald-400/50 hover:bg-white/[0.1] hover:text-white"
                >
                  Explore Our Platform
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Abstract data-inspired visual */}
            <div className="lg:col-span-5">
              <ScrollReveal variant="card" delay={140}>
                <div className="relative overflow-hidden rounded-[28px] border border-emerald-300/20 bg-[radial-gradient(120%_90%_at_20%_15%,rgba(16,185,129,0.22),transparent_60%),radial-gradient(90%_80%_at_85%_85%,rgba(20,184,166,0.16),transparent_65%),rgba(9,16,22,0.88)] p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_24px_60px_-20px_rgba(0,0,0,0.75)]">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { h: "h-24", delay: 0 },
                      { h: "h-36", delay: 0.15 },
                      { h: "h-20", delay: 0.3 },
                      { h: "h-28", delay: 0.2 },
                      { h: "h-44", delay: 0.05 },
                      { h: "h-32", delay: 0.25 },
                    ].map((bar, i) => (
                      <motion.div
                        key={i}
                        initial={reduce ? false : { opacity: 0.5, scaleY: 0.6 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        transition={{
                          duration: 0.85,
                          delay: bar.delay,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{ transformOrigin: "bottom center" }}
                        className={`${bar.h} self-end rounded-2xl border border-emerald-300/15 bg-gradient-to-t from-emerald-500/20 via-teal-400/15 to-white/[0.04]`}
                      />
                    ))}
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[11px] text-emerald-200/80">
                    <span>INGEST · VALIDATE · MODEL</span>
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]" />
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 02 — The Problem We're Solving */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
                The Challenge
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                The Problem We&apos;re Solving
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Working with real-world data rarely fails at the algorithm. It
                breaks down in preparation, validation, and disconnected tools.
              </p>
            </div>

            <div className="divide-y divide-white/10 lg:col-span-8">
              {PROBLEMS.map((item, idx) => (
                <ScrollReveal key={item.num} delay={idx * 45}>
                  <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-6">
                    <span className="font-mono text-xs font-semibold text-emerald-400 sm:col-span-1">
                      {item.num}
                    </span>
                    <h3 className="text-base font-semibold text-white sm:col-span-5">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-400 sm:col-span-6">
                      {item.desc}
                    </p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 03 — Our Solution */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
              Our Solution
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              One Unified Analytics &amp; Engineering Environment
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              Instead of stitching together spreadsheets, scripts, and separate
              reporting tools, NEXORA connects every stage of the data lifecycle
              inside a single permission-scoped workspace.
            </p>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            {[
              { label: "Cleaning Studio", to: "/docs/data-cleaning" },
              { label: "Data Quality", to: "/docs/data-quality" },
              { label: "Exploratory Data Analysis", to: "/docs/eda-guide" },
              { label: "Visualization Studio", to: "/docs/visualizations" },
              { label: "Pipeline Builder", to: "/docs/pipeline-builder" },
              { label: "ML Studio", to: "/docs/predictive-ml" },
              { label: "Reporting & Insights", to: "/docs/reports" },
            ].map((cap) => (
              <Link
                key={cap.label}
                to={cap.to}
                className="sq-btn group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.045] px-5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-200"
              >
                {cap.label}
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 04 — Mission, Vision & Philosophy */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
                Mission
              </p>
              <p className="mt-3 text-2xl font-medium leading-snug tracking-tight text-white sm:text-3xl">
                Make advanced data preparation and analytics more accessible,
                structured, and efficient.
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-teal-300">
                Vision
              </p>
              <p className="mt-3 text-2xl font-medium leading-snug tracking-tight text-white sm:text-3xl">
                Build a unified environment where data can be transformed into
                reliable knowledge and actionable intelligence.
              </p>
            </div>
          </div>

          <div className="mt-14 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
              <Compass className="h-4 w-4 text-emerald-400" />
              Engineering Philosophy
            </div>
            <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              {PHILOSOPHY.map((item) => (
                <div key={item.title} className="border-l border-emerald-400/35 pl-4">
                  <h3 className="text-sm font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 05 — Interactive Product Ecosystem */}
      <section id="ecosystem" className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
                Product Ecosystem
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Eight Connected Services
              </h2>
              <p className="mt-3 text-sm text-slate-400">
                Select a module to inspect its role inside the NEXORA ecosystem.
                For step-by-step operational guides, visit Documentation.
              </p>
            </div>
            <Link
              to="/docs"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
            >
              Read Documentation
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <EcosystemExplorer />
        </div>
      </section>

      {/* SECTION 06 — Technology & Architecture */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
              Technology &amp; Architecture
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Engineered on Proven Open-Source Foundations
            </h2>
            <p className="mt-3 text-sm text-slate-400">
              Every layer listed below is actively used in this repository.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TECH_STACK.map((tech) => (
              <div
                key={tech.name}
                className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-emerald-400/35 hover:bg-white/[0.06]"
              >
                <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-300/80">
                  {tech.group}
                </span>
                <h3 className="mt-2 text-base font-semibold text-white">
                  {tech.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {tech.role}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 07 — Security & Data Responsibility */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
                <Lock className="h-3.5 w-3.5" />
                Data Responsibility
              </div>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
                Security Built Into Every Layer
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                We document implemented safeguards accurately and distinguish
                future capabilities clearly as planned.
              </p>
            </div>
            <div className="divide-y divide-white/10 lg:col-span-8">
              {SECURITY_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-start sm:gap-6"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                  <span
                    className={`w-fit shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                      item.status === "Implemented"
                        ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                        : "border-white/15 bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 08 — Core Principles */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
            Core Principles
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Six Standards That Guide Our Engineering
          </h2>

          <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <div key={p.num}>
                <span className="font-mono text-xs text-emerald-400">
                  {p.num}
                </span>
                <h3 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  {p.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {p.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 09 — Product Vision & Roadmap */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
              Product Vision &amp; Roadmap
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Where NEXORA Is Heading
            </h2>
            <p className="mt-3 text-sm text-slate-400">
              Features are labeled honestly by current status with no invented
              release dates.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROADMAP_ITEMS.map((item) => (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${roadmapBadgeStyle(item.status)}`}
                  >
                    {item.status === "Available" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : item.status === "In development" ? (
                      <Sparkles className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {item.status}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 10 — Who Is NEXORA For? */}
      <section className="border-t border-white/10 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
            Built For
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Who Is NEXORA For?
          </h2>

          <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map((a) => (
              <div key={a.role} className="border-t border-white/15 pt-5">
                <h3 className="text-base font-semibold text-white">{a.role}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {a.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 11 — Frequently Asked Questions */}
      <section className="border-t border-white/10 py-10 sm:py-14">
        <GradientGlowFaq
          eyebrow="FAQ"
          title="Common questions about NEXORA"
          description="Direct answers grounded in current platform capabilities. Visit Documentation for complete usage guides."
          items={ABOUT_FAQS}
          contact={{
            title: "Looking for detailed module guides?",
            text: "Explore Documentation for step-by-step explanations of how NEXORA works.",
            label: "Open Documentation",
            href: "/docs",
          }}
        />
      </section>

      {/* SECTION 12 — Final CTA */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[28px] border border-emerald-300/25 bg-[radial-gradient(95%_95%_at_50%_0%,rgba(16,185,129,0.28),transparent_65%),rgba(8,20,24,0.92)] px-6 py-16 text-center sm:px-12">
            <h2 className="text-3xl font-semibold tracking-[-0.02em] text-white sm:text-5xl">
              Your Data Has More to Tell.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-emerald-50/75 sm:text-base">
              Discover a more structured way to prepare, explore, and understand
              your data.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <ExpandableAuthTrigger
                layoutId="about-cta-get-started"
                defaultMode="sign-up"
                triggerRadius="9999px"
              >
                <ArrowFillButton btnText="Get Started" to="/register" />
              </ExpandableAuthTrigger>
              <Link
                to="/docs"
                className="sq-btn inline-flex h-11 items-center justify-center rounded-full border border-emerald-200/25 bg-white/[0.08] px-6 text-sm font-medium text-white transition-colors hover:bg-white/[0.15]"
              >
                Explore Documentation
              </Link>
            </div>
          </div>
        </div>
      </section>
    </LandingLayout>
  );
}

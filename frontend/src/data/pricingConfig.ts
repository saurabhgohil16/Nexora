export interface PricingPlan {
  id: "starter" | "pro" | "enterprise";
  name: string;
  priceLabel: string;
  billingNote: string;
  description: string;
  highlighted?: boolean;
  badge?: string;
  ctaLabel: string;
  ctaTo: string;
  limits: string[];
  features: string[];
}

export interface ComparisonRow {
  capability: string;
  starter: string;
  pro: string;
  enterprise: string;
}

export interface GlidePricingTier {
  id: "starter" | "pro" | "enterprise";
  name: string;
  description: string;
  monthly: number;
  yearly: number;
  highlighted?: boolean;
  cta: string;
  ctaTo: string;
  features: { label: string; hint?: string; included?: boolean }[];
}

export const GLIDE_PRICING_PLANS: GlidePricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    description:
      "For individual analysts and engineers exploring dataset profiling, cleaning, and EDA.",
    monthly: 0,
    yearly: 0,
    cta: "Start for free",
    ctaTo: "/register",
    features: [
      { label: "1 personal workspace", included: true },
      {
        label: "Up to 50 MB / dataset",
        hint: "Supports CSV, XLSX, and XLS uploads with schema inference.",
        included: true,
      },
      { label: "12-op Data Cleaning & Quality Engine", included: true },
      { label: "EDA & Recharts Visualization Studio", included: true },
      { label: "Multi-workspace RBAC & audit logs", included: false },
      { label: "Dedicated Celery workers", included: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    description:
      "For collaborative data teams building automated pipelines, ML models, and reports.",
    monthly: 49,
    yearly: 470,
    highlighted: true,
    cta: "Get started",
    ctaTo: "/register",
    features: [
      { label: "Unlimited team workspaces & RBAC", included: true },
      {
        label: "Async Celery background jobs",
        hint: "Run large dataset profiling, pipelines, and ML training asynchronously.",
        included: true,
      },
      { label: "Visual Pipeline Builder (8 nodes)", included: true },
      {
        label: "6 Scikit-learn ML algorithms",
        hint: "Regression & classification with leak-free train/test preprocessing.",
        included: true,
      },
      { label: "Branded PDF, Excel & CSV reports", included: true },
      { label: "Dedicated VPC deployment", included: false },
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description:
      "For organizations running NEXORA in private infrastructure with dedicated resources.",
    monthly: 199,
    yearly: 1910,
    cta: "Sign in",
    ctaTo: "/login",
    features: [
      { label: "Everything in Pro", included: true },
      {
        label: "Dedicated PostgreSQL & Redis cluster",
        hint: "Deploy with included Docker Compose, Nginx, and Uvicorn workers.",
        included: true,
      },
      { label: "HMAC-SHA256 signed ML artifacts", included: true },
      { label: "Full workspace activity & audit logs", included: true },
      { label: "Custom row/file resource limits", included: true },
      { label: "Custom SMTP, CORS & Nginx config", included: true },
    ],
  },
];

export const PRICING_NOTICE =
  "Informational Preview: Billing and automated subscription checkout are not enabled in this release. All plan tiers below outline planned workspace quotas alongside currently available platform capabilities.";

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    priceLabel: "$0",
    billingNote: "Free informational tier",
    description:
      "For individual analysts and engineers exploring dataset profiling, cleaning, and EDA.",
    ctaLabel: "Get Started",
    ctaTo: "/register",
    limits: [
      "1 personal workspace",
      "Up to 50 MB per uploaded file",
      "Up to 500,000 rows / 200 columns",
      "Local workspace storage",
    ],
    features: [
      "CSV, XLSX, and XLS ingestion",
      "12-operation Data Cleaning Studio",
      "5-dimension Data Quality scoring",
      "Exploratory Data Analysis & Recharts",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceLabel: "$49",
    billingNote: "per user / month (planned)",
    description:
      "For collaborative data teams building automated pipelines, ML models, and executive reports.",
    highlighted: true,
    badge: "Recommended",
    ctaLabel: "Get Started",
    ctaTo: "/register",
    limits: [
      "Unlimited team workspaces & RBAC",
      "Up to 50 MB per uploaded file",
      "Async Celery background processing",
      "Full transformation & version history",
    ],
    features: [
      "Everything in Starter",
      "Visual @xyflow/react Pipeline Builder",
      "6 Scikit-learn ML algorithms & prediction UI",
      "Branded PDF, Excel & CSV Reports Center",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceLabel: "Custom",
    billingNote: "Self-hosted Docker / VPC",
    description:
      "For organizations deploying NEXORA in private infrastructure with dedicated workers.",
    ctaLabel: "Sign In",
    ctaTo: "/login",
    limits: [
      "Dedicated PostgreSQL & Redis cluster",
      "Configurable row/file resource limits",
      "Multi-worker Celery concurrency",
      "Persistent volume or custom storage",
    ],
    features: [
      "Everything in Pro",
      "HMAC-SHA256 signed ML artifact storage",
      "Full workspace activity & audit logs",
      "Custom CORS, SMTP & Nginx deployment",
    ],
  },
];

export const PLAN_COMPARISON: ComparisonRow[] = [
  {
    capability: "Workspace & RBAC Management",
    starter: "Personal Workspace",
    pro: "Multi-Workspace + Roles",
    enterprise: "Unlimited + Audit Trail",
  },
  {
    capability: "Dataset Upload (CSV / XLSX / XLS)",
    starter: "Up to 50 MB",
    pro: "Up to 50 MB",
    enterprise: "Configurable Limit",
  },
  {
    capability: "Data Cleaning & Versioning",
    starter: "12 Ops + Restore",
    pro: "12 Ops + Restore",
    enterprise: "12 Ops + Restore",
  },
  {
    capability: "Data Quality & EDA Engine",
    starter: "Included",
    pro: "Included",
    enterprise: "Included",
  },
  {
    capability: "Visual Pipeline Builder",
    starter: "8 Core Nodes",
    pro: "8 Core Nodes + Retry",
    enterprise: "Dedicated Celery Workers",
  },
  {
    capability: "Predictive ML (Scikit-learn)",
    starter: "6 Algorithms",
    pro: "6 Algorithms + Signed Artifacts",
    enterprise: "Custom Resource Limits",
  },
  {
    capability: "PDF, Excel & CSV Reports",
    starter: "Included",
    pro: "Included",
    enterprise: "Included",
  },
  {
    capability: "Online Billing & Checkout",
    starter: "Not Yet Implemented",
    pro: "Planned",
    enterprise: "Custom Invoicing (Planned)",
  },
];

export const PRICING_FAQS = [
  {
    q: "Is online payment or subscription billing active right now?",
    a: "No. NEXORA currently presents plan tiers for informational and capacity-planning purposes only. Creating an account via Get Started provisions a real workspace immediately without payment.",
  },
  {
    q: "Are all analytical features available when I register?",
    a: "Yes. Dataset Management, Cleaning Studio, Data Quality Engine, EDA, Visualization Studio, Pipeline Builder, Predictive ML, and Reports Center are all functional in the authenticated workspace.",
  },
  {
    q: "Can we self-host NEXORA for enterprise workloads?",
    a: "Yes. The repository includes a production Docker Compose stack with Nginx, FastAPI/Uvicorn workers, PostgreSQL 16, Redis 7, and Celery background workers.",
  },
];

export interface TourStep {
  target: string;
  title: string;
  description: string;
  route?: string;
}

export interface TourDefinition {
  id: string;
  title: string;
  category: "overview" | "workflow" | "module";
  steps: TourStep[];
}

export const TOURS: Record<string, TourDefinition> = {
  "app-overview": {
    id: "app-overview",
    title: "Application Overview Tour",
    category: "overview",
    steps: [
      {
        target: "sidebar-nav",
        title: "Navigation Sidebar",
        description:
          "Switch between NEXORA modules here—from Dataset Management and Data Cleaning to Pipelines, Predictive ML, Reports, and the Academy.",
      },
      {
        target: "workspace-selector",
        title: "Workspace Selector",
        description:
          "Workspaces isolate your datasets, pipelines, models, and team members. Switch workspaces or create a new one anytime.",
      },
      {
        target: "topbar-search",
        title: "Workspace Search",
        description:
          "Quickly locate items across your active workspace from the top navigation bar.",
      },
      {
        target: "topbar-notifications",
        title: "Notifications Center",
        description:
          "Track background job completions—like dataset profiling, pipeline runs, and ML training—with direct links to results.",
      },
      {
        target: "topbar-help",
        title: "Help & Product Tours",
        description:
          "Reopen this menu anytime to replay the Application Tour, launch a page-specific tour, or open NEXORA Academy.",
      },
      {
        target: "topbar-user",
        title: "Profile & Settings",
        description:
          "Manage your profile photo, password, active sessions, preferences, and workspace team roles.",
      },
      {
        target: "dashboard-kpis",
        title: "Executive BI Telemetry",
        description:
          "Monitor real workspace metrics calculated directly from your datasets, quality checks, pipelines, and trained models.",
        route: "/app",
      },
    ],
  },
  "data-workflow": {
    id: "data-workflow",
    title: "Data Analysis Workflow Tour",
    category: "workflow",
    steps: [
      {
        target: "nav-datasets",
        title: "1. Dataset Management",
        description:
          "Start by uploading CSV, XLSX, or XLS files. NEXORA validates schemas, preserves original files, and generates paginated previews.",
      },
      {
        target: "nav-quality",
        title: "2. Data Quality Engine",
        description:
          "Assess completeness, uniqueness, validity, consistency, and type correctness before cleaning or modeling.",
      },
      {
        target: "nav-cleaning",
        title: "3. Data Cleaning Studio",
        description:
          "Apply 12 deterministic Pandas/NumPy operations with before/after previews and safe dataset versioning.",
      },
      {
        target: "nav-eda",
        title: "4. Exploratory Data Analysis",
        description:
          "Inspect summary statistics, missing-value breakdowns, histograms, and Pearson/Spearman correlation matrices.",
      },
      {
        target: "nav-visualizations",
        title: "5. Visualization Studio",
        description:
          "Build and save 7 Recharts chart types with column compatibility validation and image/JSON export.",
      },
      {
        target: "nav-pipelines",
        title: "6. Visual Pipeline Builder",
        description:
          "Chain 8 validated DAG nodes for repeatable transformations with Celery background execution and logs.",
      },
      {
        target: "nav-ml",
        title: "7. Predictive Analytics",
        description:
          "Train Scikit-learn regression and classification models with leak-free preprocessing and live prediction forms.",
      },
      {
        target: "nav-reports",
        title: "8. Reports Center",
        description:
          "Export polished PDF, multi-sheet Excel, and CSV reports summarizing your workspace telemetry.",
      },
    ],
  },
  "tour-datasets": {
    id: "tour-datasets",
    title: "Dataset Management Tour",
    category: "module",
    steps: [
      {
        target: "datasets-header",
        title: "Dataset Management",
        description:
          "Upload, search, sort, and manage CSV, XLSX, and XLS datasets scoped to your active workspace.",
        route: "/app/datasets",
      },
      {
        target: "datasets-upload-btn",
        title: "Upload Dataset",
        description:
          "Upload a file up to 50 MB. NEXORA validates file magic bytes, infers column types, and queues profiling.",
      },
      {
        target: "datasets-list",
        title: "Dataset Catalog & Actions",
        description:
          "Open any dataset to inspect its spreadsheet preview, schema, profiling summary, versions, or download the original file.",
      },
    ],
  },
  "tour-cleaning": {
    id: "tour-cleaning",
    title: "Data Cleaning Studio Tour",
    category: "module",
    steps: [
      {
        target: "cleaning-header",
        title: "Data Cleaning Studio",
        description:
          "Select a dataset and apply 12 deterministic Pandas/NumPy cleaning operations without overwriting your original file.",
        route: "/app/cleaning",
      },
      {
        target: "cleaning-controls",
        title: "Configure & Preview Operations",
        description:
          "Preview affected rows and before/after samples before committing a new dataset version.",
      },
    ],
  },
  "tour-quality": {
    id: "tour-quality",
    title: "Data Quality Engine Tour",
    category: "module",
    steps: [
      {
        target: "quality-header",
        title: "Data Quality Engine",
        description:
          "Measure completeness, uniqueness, validity, consistency, and type correctness with actionable column recommendations.",
        route: "/app/quality",
      },
    ],
  },
  "tour-eda": {
    id: "tour-eda",
    title: "EDA Explorer Tour",
    category: "module",
    steps: [
      {
        target: "eda-header",
        title: "Exploratory Data Analysis",
        description:
          "Compute numerical summaries, categorical frequencies, missing-value profiles, histograms, and correlation heatmaps.",
        route: "/app/eda",
      },
    ],
  },
  "tour-visualizations": {
    id: "tour-visualizations",
    title: "Visualization Studio Tour",
    category: "module",
    steps: [
      {
        target: "viz-header",
        title: "Visualization Studio",
        description:
          "Configure Bar, Line, Area, Pie, Scatter, Histogram, and Heatmap charts backed by real dataset aggregations.",
        route: "/app/visualizations",
      },
    ],
  },
  "tour-pipelines": {
    id: "tour-pipelines",
    title: "Pipeline Builder Tour",
    category: "module",
    steps: [
      {
        target: "pipelines-header",
        title: "Visual Data Pipeline Builder",
        description:
          "Connect 8 node types on the React Flow canvas, validate for cycles, and execute workflows in the background.",
        route: "/app/pipelines",
      },
    ],
  },
  "tour-ml": {
    id: "tour-ml",
    title: "Predictive Analytics Tour",
    category: "module",
    steps: [
      {
        target: "ml-header",
        title: "Predictive Analytics (Scikit-learn)",
        description:
          "Train regression or classification models with leak-free train/test splitting, inspect metrics, and run predictions.",
        route: "/app/ml",
      },
    ],
  },
  "tour-reports": {
    id: "tour-reports",
    title: "Reports Center Tour",
    category: "module",
    steps: [
      {
        target: "reports-header",
        title: "Executive Reports & Exports",
        description:
          "Generate branded PDF, multi-sheet Excel, or CSV reports combining dataset metadata, quality, EDA, pipelines, and ML metrics.",
        route: "/app/reports",
      },
    ],
  },
  "tour-academy": {
    id: "tour-academy",
    title: "NEXORA Academy Tour",
    category: "module",
    steps: [
      {
        target: "academy-header",
        title: "NEXORA Academy",
        description:
          "Browse 11 module categories, search step-by-step guides, inspect visual UI callouts, and track your learning.",
        route: "/app/academy",
      },
    ],
  },
};

export const ROUTE_TO_PAGE_TOUR: Record<string, string> = {
  "/app": "app-overview",
  "/app/datasets": "tour-datasets",
  "/app/cleaning": "tour-cleaning",
  "/app/quality": "tour-quality",
  "/app/eda": "tour-eda",
  "/app/visualizations": "tour-visualizations",
  "/app/pipelines": "tour-pipelines",
  "/app/ml": "tour-ml",
  "/app/reports": "tour-reports",
  "/app/academy": "tour-academy",
};

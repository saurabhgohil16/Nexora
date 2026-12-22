export interface DocSection {
  heading: string;
  body: string;
  bullets?: string[];
  code?: string;
}

export interface DocArticle {
  slug: string;
  category: string;
  title: string;
  summary: string;
  status: "available" | "planned";
  sections: DocSection[];
}

export const DOC_ARTICLES: DocArticle[] = [
  {
    slug: "getting-started",
    category: "Overview",
    title: "Getting Started with NEXORA",
    summary:
      "Understand the NEXORA architecture, create your first account, and navigate the authenticated workspace.",
    status: "available",
    sections: [
      {
        heading: "Platform Overview",
        body: "NEXORA unifies dataset ingestion, cleaning, quality assessment, exploratory analysis, visualization, DAG pipelines, machine learning, and executive reporting in one workspace.",
        bullets: [
          "Register an account at /register to automatically provision your personal workspace.",
          "Switch or create team workspaces anytime from the top navigation bar.",
          "Check live API, PostgreSQL, and Redis readiness at /status.",
        ],
      },
      {
        heading: "Recommended Workflow",
        body: "Most teams follow a structured 5-step flow inside NEXORA:",
        bullets: [
          "1. Upload CSV, XLSX, or XLS datasets in Datasets.",
          "2. Inspect completeness, duplicates, and outliers in Data Quality.",
          "3. Apply reversible transformations in Cleaning Studio.",
          "4. Explore correlations and charts in EDA Explorer & Visualization Studio.",
          "5. Automate repeatable steps in Pipelines, train models in Predictive ML, and export PDF/Excel reports in Reports Center.",
        ],
      },
    ],
  },
  {
    slug: "account-and-workspaces",
    category: "Platform",
    title: "Account & Workspace Management",
    summary:
      "Manage user profiles, JWT sessions, password recovery, and role-based workspace access control.",
    status: "available",
    sections: [
      {
        heading: "Authentication & Sessions",
        body: "NEXORA uses bcrypt password hashing, short-lived JWT access tokens, and rotating refresh tokens with reuse-attack family revocation.",
        bullets: [
          "Expired access tokens are refreshed automatically in the background.",
          "Password reset links use single-use, expiring tokens.",
          "Changing your password revokes all active refresh sessions.",
        ],
      },
      {
        heading: "Workspace Roles (RBAC)",
        body: "Every workspace enforces server-side membership and role checks:",
        bullets: [
          "Owner / Admin: Update workspace metadata, invite members, assign roles, and remove members.",
          "Editor: Upload datasets, run cleaning operations, build pipelines, and train ML models.",
          "Viewer: Read-only access to datasets, previews, dashboards, and reports.",
        ],
      },
    ],
  },
  {
    slug: "dataset-management",
    category: "Data Engineering",
    title: "Dataset Upload & Management",
    summary:
      "Upload CSV and Excel files with format validation, paginated spreadsheet previews, and version snapshots.",
    status: "available",
    sections: [
      {
        heading: "Supported Formats & Validation",
        body: "NEXORA validates file extensions, file header magic bytes, size limits (default 50 MB), and row/column bounds before profiling.",
        bullets: [
          "Supported formats: .csv, .xlsx (openpyxl), and .xls (xlrd).",
          "Original uploaded files are preserved alongside immutable version snapshots.",
          "Spreadsheet preview loads paginated slices from the backend so large files never freeze your browser.",
        ],
      },
    ],
  },
  {
    slug: "data-cleaning",
    category: "Data Engineering",
    title: "Data Cleaning Guide",
    summary:
      "Apply 12 Pandas/NumPy transformations with non-mutating before/after previews and one-click version restoration.",
    status: "available",
    sections: [
      {
        heading: "Supported Cleaning Operations",
        body: "Cleaning Studio supports 12 deterministic operations backed by Pandas and NumPy:",
        bullets: [
          "Detect missing values, fill missing numeric (mean/median/mode/zero/constant), and fill missing categorical.",
          "Remove duplicates, rename columns, delete columns, and convert data types.",
          "Filter rows, remove unwanted records, standardize text (case/whitespace), numerical transforms (log1p/sqrt/z-score/min-max), and sort records.",
        ],
      },
      {
        heading: "Preview & Restore",
        body: "Click Preview before applying any operation to inspect affected columns, row counts, and before/after sample rows. Every applied operation creates a new dataset version and records full audit history.",
      },
    ],
  },
  {
    slug: "data-quality",
    category: "Data Engineering",
    title: "Data Quality Engine Guide",
    summary:
      "Understand NEXORA's 5-dimension quality score, IQR outlier detection, and automated recommendations.",
    status: "available",
    sections: [
      {
        heading: "Scoring Dimensions",
        body: "Every ready dataset is scored from 0 to 100 across five weighted dimensions:",
        bullets: [
          "Completeness (30%): Ratio of non-null cells.",
          "Uniqueness (20%): Ratio of non-duplicate rows.",
          "Validity (20%): Format checks (e.g., email syntax, empty strings, numeric infinities).",
          "Consistency (15%): Casing and leading/trailing whitespace uniformity.",
          "Type Correctness (15%): Detection of mixed or mistyped string-numeric columns.",
        ],
      },
    ],
  },
  {
    slug: "eda-guide",
    category: "Analytics",
    title: "Exploratory Data Analysis Guide",
    summary:
      "Compute numerical statistics, categorical distributions, missing-value charts, and Pearson/Spearman correlations.",
    status: "available",
    sections: [
      {
        heading: "Statistical Metrics",
        body: "EDA Explorer computes exact column-level statistics directly from your dataset:",
        bullets: [
          "Numerical: Mean, Median, Mode, Min, Max, Sample Variance, Std Dev, Q1, Q3, IQR, and IQR outlier fences.",
          "Categorical: Unique value counts, most frequent values, and top category percentages.",
          "Correlations: Toggleable Pearson and Spearman correlation heatmaps.",
        ],
      },
    ],
  },
  {
    slug: "visualization-guide",
    category: "Analytics",
    title: "Visualization Studio Guide",
    summary:
      "Build, filter, save, and export Recharts visualizations across 7 chart types.",
    status: "available",
    sections: [
      {
        heading: "Chart Types & Compatibility",
        body: "Visualization Studio validates column types before rendering:",
        bullets: [
          "Bar, Line, Area, and Pie charts with Count, Sum, Avg, Min, or Max aggregations.",
          "Scatter plots (numeric X & Y, sampled up to 500 points for large datasets).",
          "Histograms (12-bin numeric distributions) and Correlation Heatmaps.",
          "Export rendered charts as PNG images or JSON data, and save configurations to PostgreSQL.",
        ],
      },
    ],
  },
  {
    slug: "pipeline-builder",
    category: "Automation",
    title: "Visual Pipeline Builder Guide",
    summary:
      "Design DAG workflows with @xyflow/react, validate dependencies, and execute with Celery.",
    status: "available",
    sections: [
      {
        heading: "8 Executable Node Types",
        body: "Connect nodes on the canvas to form a Directed Acyclic Graph (DAG):",
        bullets: [
          "Dataset Input, Data Validation, Missing Values, Duplicate Removal, Column Transform, Row Filtering, Aggregation, and Output Generation.",
          "DAG validation detects circular dependencies, disconnected nodes, and missing configurations before execution.",
          "Inspect node-level row counts, structured logs, generated output datasets, and retry failed runs.",
        ],
      },
    ],
  },
  {
    slug: "predictive-analytics",
    category: "Intelligence",
    title: "Predictive Analytics & ML Guide",
    summary:
      "Train leak-free Scikit-learn regression and classification models and generate validated predictions.",
    status: "available",
    sections: [
      {
        heading: "Supported Algorithms & Leak Prevention",
        body: "Train/test splitting is executed before fitting any imputer, scaler, or one-hot encoder.",
        bullets: [
          "Regression: Linear Regression, Decision Tree Regressor, Random Forest Regressor (MAE, MSE, RMSE, R²).",
          "Classification: Logistic Regression, Decision Tree Classifier, Random Forest Classifier (Accuracy, Precision, Recall, F1, Confusion Matrix, ROC-AUC).",
          "Model artifacts are signed with HMAC-SHA256 and verified before prediction.",
        ],
      },
    ],
  },
  {
    slug: "reports-and-exports",
    category: "Reporting",
    title: "Reports & Exports Guide",
    summary:
      "Generate branded PDF analytical reports, multi-sheet Excel workbooks, CSVs, and ML evaluation exports.",
    status: "available",
    sections: [
      {
        heading: "Export Formats",
        body: "Use Reports Center (/app/reports) to combine dataset metadata, quality scores, EDA tables, visualizations, pipeline runs, and ML metrics into downloadable files:",
        bullets: [
          "PDF: Branded NEXORA report with tables and embedded quality vector chart.",
          "XLSX: Multi-sheet Excel workbook (Summary, EDA_Numerical, ML_Models).",
          "CSV & JSON: Structured summary CSVs and full ML model evaluation JSON.",
        ],
      },
      {
        heading: "Planned Cloud Storage Integration",
        body: "Datasets and model artifacts currently use local persistent storage (with Docker volume support). Direct S3 / GCS object storage adapters are planned for a future release.",
      },
    ],
  },
  {
    slug: "troubleshooting",
    category: "Support",
    title: "Troubleshooting & FAQs",
    summary:
      "Resolve common upload validation, pipeline DAG, and environment connectivity issues.",
    status: "available",
    sections: [
      {
        heading: "Common Issues",
        bullets: [
          "Malformed file error on upload: Ensure .xlsx files are valid Excel workbooks and .csv files do not contain binary null bytes.",
          "Circular dependency error in Pipelines: Remove any cycle in your node connections so data flows strictly left-to-right.",
          "Backend health degraded at /status: Confirm PostgreSQL (port 5432) and Redis (port 6379) are running.",
        ],
        body: "If an issue persists, check /status for live PostgreSQL and Redis dependency diagnostics.",
      },
    ],
  },
];

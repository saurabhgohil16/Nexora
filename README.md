# NEXORA — Intelligent Data Analytics & Engineering Platform

NEXORA is an enterprise SaaS platform for dataset management, automated data cleaning and quality scoring, exploratory data analysis (EDA), interactive visualization, visual DAG pipeline orchestration, predictive machine learning, and executive BI reporting.

## Core Capabilities

- **Public Landing Website:** Animated Three.js WebGL hero, interactive workflow explorer, capability showcase, and FAQ.
- **Authentication & Multi-Tenant Workspaces:** Registration, login, JWT access tokens, refresh token rotation with reuse detection, single-use password reset, and workspace RBAC (`owner`, `admin`, `editor`, `viewer`).
- **Dataset Management Engine:** Secure CSV/XLSX/XLS upload with magic-byte and size validation, paginated spreadsheet preview, schema profiling, versioning, and original file download.
- **Data Cleaning Studio & Data Quality Engine:** 12 Pandas/NumPy cleaning operations with before/after preview, immutable versioning, version restoration, and 5-dimension quality scoring + IQR outlier detection.
- **EDA & Visualization Studio:** Numerical/categorical/missing/correlation/distribution statistics and Recharts builder (`bar`, `line`, `pie`, `scatter`, `histogram`, `area`, `heatmap`) with PostgreSQL persistence and PNG/JSON export.
- **Visual Data Pipeline Builder:** `@xyflow/react` DAG editor with 8 executable node types, circular dependency detection, topological execution, Celery async support, logs, and retry recovery.
- **Predictive Analytics Engine:** Leak-free Scikit-learn training (6 regression & classification algorithms), evaluation metrics, HMAC-SHA256 signed model artifacts, and validated prediction UI.
- **BI Dashboard & Reports Center:** Real-time workspace KPIs, trend charts, activity feed, and branded PDF (`reportlab`), multi-sheet Excel (`.xlsx`), and CSV report exports.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Axios, Recharts, `@xyflow/react`, Three.js, React Hook Form, Zod, Lucide React
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Pandas, NumPy, Scikit-learn, ReportLab, Celery
- **Infrastructure:** PostgreSQL 16, Redis 7, Nginx, Docker & Docker Compose

## Quick Start (Development)

```bash
cp .env.example .env
docker-compose up --build
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:8000
- **Swagger UI:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/v1/health

## Testing

```bash
# Backend integration & unit tests (19 tests)
cd backend
python -m pytest -v

# Frontend TypeScript & production build
cd frontend
npm run typecheck
npm run build
```

## Documentation

- [Design System](docs/DESIGN_SYSTEM.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [API & Database Schema](docs/API_AND_SCHEMA.md)
- [Local & Docker Setup](docs/SETUP.md)
- [Environment Variables](docs/ENVIRONMENT.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)

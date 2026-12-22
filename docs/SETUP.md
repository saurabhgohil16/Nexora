# NEXORA — Setup Guide

## Prerequisites

- **Docker & Docker Compose** (recommended for full stack)
- **Node.js 22+** & **npm** (for local frontend development)
- **Python 3.12+** (for local backend development)

## Option A: Full Stack via Docker Compose (Recommended)

1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`postgres`, `redis`, `backend`, `celery_worker`, `frontend`):
   ```bash
   docker-compose up --build
   ```
3. Verify endpoints:
   - Frontend: `http://localhost:5173`
   - Backend Root: `http://localhost:8000/`
   - Health Check: `http://localhost:8000/api/v1/health`
   - Swagger UI: `http://localhost:8000/docs`

## Option B: Local Development (Without Docker for App Processes)

### 1. Start Backing Services
```bash
docker-compose up -d postgres redis
```

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Run Alembic Migrations
```bash
cd backend
alembic upgrade head
```

### 4. Start Celery Worker (Optional)
```bash
cd backend
celery -A app.tasks.celery_app worker --loglevel=info
```

### 5. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

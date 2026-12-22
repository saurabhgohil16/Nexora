from datetime import datetime, timezone
from difflib import SequenceMatcher
import re
import uuid

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.activity_report import GeneratedReport
from app.models.cleaning import DataQualityReport, TransformationOperation
from app.models.dataset import Dataset
from app.models.ml_model import MLModel
from app.models.notification import Notification
from app.models.pipeline import PipelineWorkflow
from app.models.search import SearchHistory
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMembership
from app.schemas.search import (
    RecommendationItem,
    RecommendationsResponse,
    RecordSearchRequest,
    SearchHistoryItem,
    SearchResponse,
    SearchResultItem,
)
from app.services.workspace_service import WorkspaceService

# Maintainable synonym dictionary mapping user language to platform terms
SYNONYMS: dict[str, list[str]] = {
    "clean": ["cleaning", "dedupe", "duplicate", "impute", "missing", "null", "transform"],
    "cleanup": ["cleaning", "quality", "missing"],
    "missing": ["null", "nan", "completeness", "quality", "cleaning", "impute"],
    "null": ["missing", "quality", "cleaning"],
    "duplicate": ["dedupe", "uniqueness", "cleaning", "quality"],
    "chart": ["visualization", "graph", "plot", "recharts", "bar", "line", "pie", "scatter"],
    "charts": ["visualization", "graph", "plot", "eda"],
    "graph": ["visualization", "chart", "plot"],
    "plot": ["visualization", "chart", "histogram"],
    "predict": ["predictive", "ml", "model", "machine learning", "regression", "classification"],
    "prediction": ["predictive", "ml", "model", "regression", "classification"],
    "forecast": ["predictive", "ml", "model"],
    "ml": ["predictive", "model", "scikit", "regression", "classification"],
    "workflow": ["pipeline", "dag", "node", "automation"],
    "etl": ["pipeline", "cleaning", "dataset"],
    "export": ["report", "pdf", "excel", "csv", "download"],
    "pdf": ["report", "export"],
    "excel": ["xlsx", "xls", "report", "dataset"],
    "team": ["workspace", "member", "role", "settings"],
    "member": ["workspace", "team", "role"],
    "password": ["security", "settings", "account", "session"],
    "avatar": ["profile", "photo", "settings"],
    "help": ["academy", "docs", "guide", "tutorial", "onboarding"],
    "guide": ["academy", "docs", "tutorial"],
    "tutorial": ["academy", "docs", "guide"],
}

MODULE_INDEX: list[tuple[str, str, str, str, str]] = [
    ("mod-overview", "Overview Dashboard", "Real-time workspace KPIs, upload trends, quality SLA, and Getting Started Checklist.", "/app", "dashboard home kpi metrics bi telemetry"),
    ("mod-datasets", "Datasets", "Upload, validate, preview, and version CSV, XLSX, and XLS datasets.", "/app/datasets", "upload csv excel table schema preview data"),
    ("mod-cleaning", "Data Cleaning Studio", "12 deterministic Pandas/NumPy transformations with before/after preview and versioning.", "/app/cleaning", "clean transform missing null duplicate impute filter sort"),
    ("mod-quality", "Data Quality Engine", "5-dimension quality scoring for completeness, uniqueness, validity, consistency, and types.", "/app/quality", "quality score missing duplicate outlier invalid check"),
    ("mod-eda", "Exploratory Data Analysis (EDA)", "Numerical stats, categorical frequencies, missing-value charts, histograms, and correlations.", "/app/eda", "eda statistics mean median correlation heatmap histogram"),
    ("mod-viz", "Visualization Studio", "Create, save, and export Bar, Line, Area, Pie, Scatter, Histogram, and Heatmap charts.", "/app/visualizations", "charts graphs plots bar line pie scatter area visualization"),
    ("mod-pipelines", "Visual Pipeline Builder", "Chain 8 validated DAG nodes with Celery execution, logs, and retry recovery.", "/app/pipelines", "pipeline workflow dag etl nodes execution logs"),
    ("mod-ml", "Predictive Analytics & ML", "Train Scikit-learn regression and classification models and generate validated predictions.", "/app/ml", "ml predictive model train regression classification scikit"),
    ("mod-reports", "Reports Center", "Export branded PDF, multi-sheet Excel, CSV, and ML evaluation reports.", "/app/reports", "report pdf excel csv export download summary"),
    ("mod-academy", "NEXORA Academy", "Interactive product tours, step-by-step guides, visual UI callouts, and video placeholders.", "/app/academy", "academy help tutorial learn guide tour video"),
    ("mod-notifications", "Notifications", "Review job completions, pipeline failures, ML alerts, and workspace events.", "/app/notifications", "alerts notifications unread jobs"),
    ("mod-settings-profile", "Profile Settings", "Update display name, job title, and upload a validated profile photo.", "/app/settings/profile", "profile avatar photo name account"),
    ("mod-settings-security", "Security Settings", "Change password, view active refresh-token sessions, and sign out all devices.", "/app/settings/security", "security password session logout auth"),
    ("mod-settings-workspace", "Workspace Settings", "Manage workspace details, member invitations, RBAC roles, and deletion.", "/app/settings/workspace", "workspace team members roles invite settings"),
    ("mod-settings-prefs", "Preferences", "Configure default workspace, startup view, and dashboard layout density.", "/app/settings/preferences", "preferences default theme layout"),
]

ACADEMY_INDEX: list[tuple[str, str, str, str]] = [
    ("getting-started", "Getting Started with NEXORA", "Quickstart walkthrough from workspace setup to your first report.", "/app/academy/getting-started"),
    ("dataset-upload-and-management", "Dataset Upload & Management Guide", "CSV/XLSX/XLS validation, previewing rows, and version history.", "/app/academy/dataset-upload-and-management"),
    ("data-cleaning-guide", "Data Cleaning Studio Guide", "Step-by-step usage of all 12 Pandas/NumPy transformations.", "/app/academy/data-cleaning-guide"),
    ("data-quality-guide", "Data Quality Engine Guide", "Understanding completeness, uniqueness, validity, consistency, and outliers.", "/app/academy/data-quality-guide"),
    ("exploratory-data-analysis-guide", "EDA Explorer Guide", "Interpreting summary stats, distributions, and Pearson/Spearman matrices.", "/app/academy/exploratory-data-analysis-guide"),
    ("visualization-guide", "Visualization Studio Guide", "Configuring chart compatibility, aggregations, colors, and exports.", "/app/academy/visualization-guide"),
    ("pipeline-builder-guide", "Pipeline Builder Guide", "Connecting 8 DAG node types and reading execution logs.", "/app/academy/pipeline-builder-guide"),
    ("predictive-analytics-guide", "Predictive Analytics Guide", "Training leak-free Scikit-learn models and validating predictions.", "/app/academy/predictive-analytics-guide"),
    ("reports-and-exports", "Reports & Exports Guide", "Generating PDF, multi-sheet Excel, and CSV executive reports.", "/app/academy/reports-and-exports"),
    ("account-and-settings-guide", "Account, Security & Profile Guide", "Managing avatar uploads, passwords, active sessions, and preferences.", "/app/academy/account-and-settings-guide"),
]


def _tokenize(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-z0-9]+", text.lower()) if len(t) >= 2]


def _detect_intent(query: str) -> tuple[str | None, list[str]]:
    q = query.lower().strip()
    if any(p in q for p in ["latest dataset", "latest uploaded", "newest dataset", "recent dataset"]):
        return "latest_datasets", ["dataset", "upload"]
    if any(p in q for p in ["missing value", "missing data", "with null", "have null"]):
        return "datasets_with_missing", ["missing", "quality", "cleaning"]
    if any(p in q for p in ["not been cleaned", "uncleaned", "never cleaned"]):
        return "uncleaned_datasets", ["cleaning", "dataset"]
    if any(p in q for p in ["recent report", "latest report", "my reports"]):
        return "recent_reports", ["report", "export"]
    if any(p in q for p in ["where can i create visualization", "create chart", "make chart"]):
        return "module_navigation", ["visualization", "chart"]
    if any(p in q for p in ["how do i build a data pipeline", "build pipeline", "create pipeline"]):
        return "module_navigation", ["pipeline", "workflow"]
    return None, []


def _expand_terms(tokens: list[str], extra: list[str]) -> list[str]:
    expanded = set(extra)
    for tok in tokens:
        if tok in SYNONYMS:
            expanded.update(SYNONYMS[tok])
        for key, vals in SYNONYMS.items():
            if tok == key or tok in vals:
                expanded.add(key)
    expanded.difference_update(tokens)
    return sorted(expanded)[:10]


def _score_candidate(
    *,
    query_lower: str,
    tokens: list[str],
    expanded: list[str],
    title: str,
    description: str,
    keywords: str = "",
) -> tuple[float, str | None]:
    t_low = title.lower()
    d_low = description.lower()
    k_low = keywords.lower()
    reason: str | None = None
    score = 0.0

    if not query_lower:
        return 0.0, None

    if t_low == query_lower:
        score += 120
        reason = "Exact title match"
    elif query_lower in t_low:
        score += 85
        reason = "Title match"
    elif query_lower in d_low or query_lower in k_low:
        score += 55
        reason = "Description / keyword match"

    title_words = _tokenize(t_low)
    for tok in tokens:
        if tok in title_words:
            score += 24
            reason = reason or f"Matched '{tok}' in title"
        elif any(tok in w for w in title_words):
            score += 14
            reason = reason or f"Partial match '{tok}'"
        elif tok in k_low:
            score += 16
            reason = reason or f"Matched keyword '{tok}'"
        elif tok in d_low:
            score += 10
            reason = reason or f"Matched '{tok}'"
        else:
            # Fuzzy typo tolerance
            best = max((SequenceMatcher(None, tok, w).ratio() for w in title_words), default=0.0)
            if best >= 0.72:
                score += 22 * best
                reason = reason or f"Similar to '{tok}'"

    for syn in expanded:
        if syn in t_low:
            score += 14
            reason = reason or f"Related term '{syn}'"
        elif syn in k_low or syn in d_low:
            score += 8
            reason = reason or f"Synonym '{syn}'"

    return round(score, 2), reason


class SearchService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ws_service = WorkspaceService(db)

    def _accessible_workspaces(
        self, user: User, active_ws_id: uuid.UUID | None
    ) -> tuple[list[Workspace], dict[uuid.UUID, str]]:
        if active_ws_id is not None:
            # Verify access if caller hints a specific active workspace
            self.ws_service.require_member(
                workspace_id=active_ws_id, user_id=user.id
            )
        rows = list(
            self.db.scalars(
                select(Workspace)
                .join(WorkspaceMembership, WorkspaceMembership.workspace_id == Workspace.id)
                .where(WorkspaceMembership.user_id == user.id)
            ).all()
        )
        return rows, {ws.id: ws.name for ws in rows}

    def search(
        self,
        *,
        user: User,
        query: str,
        resource_type: str | None = None,
        sort: str = "relevance",
        workspace_id: uuid.UUID | None = None,
        context_path: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> SearchResponse:
        q = query.strip()
        q_low = q.lower()
        tokens = _tokenize(q_low)
        intent, intent_terms = _detect_intent(q_low)
        expanded = _expand_terms(tokens, intent_terms)

        workspaces, ws_names = self._accessible_workspaces(user, workspace_id)
        ws_ids = list(ws_names.keys())
        ctx = (context_path or "").lower()

        candidates: list[SearchResultItem] = []

        # 1. Modules
        for mod_id, title, desc, dest, kw in MODULE_INDEX:
            score, reason = _score_candidate(
                query_lower=q_low,
                tokens=tokens,
                expanded=expanded,
                title=title,
                description=desc,
                keywords=kw,
            )
            if intent == "module_navigation" and any(t in kw for t in intent_terms):
                score += 45
                reason = "Intent match"
            if ctx.startswith("/app/datasets") and mod_id in ("mod-datasets", "mod-cleaning", "mod-quality"):
                score += 6 if score > 0 else 0
            if score > 0:
                candidates.append(
                    SearchResultItem(
                        id=mod_id,
                        type="module",
                        title=title,
                        description=desc,
                        destination=dest,
                        matched_reason=reason,
                        score=score,
                    )
                )

        # 2. Academy & Docs
        for slug, title, desc, dest in ACADEMY_INDEX:
            score, reason = _score_candidate(
                query_lower=q_low,
                tokens=tokens,
                expanded=expanded,
                title=title,
                description=desc,
                keywords=slug.replace("-", " "),
            )
            if ctx.startswith(("/app/academy", "/docs")) and score > 0:
                score += 8
            if score > 0:
                candidates.append(
                    SearchResultItem(
                        id=f"academy-{slug}",
                        type="academy",
                        title=title,
                        description=desc,
                        destination=dest,
                        matched_reason=reason,
                        score=score,
                    )
                )
                candidates.append(
                    SearchResultItem(
                        id=f"docs-{slug}",
                        type="docs",
                        title=f"Docs: {title}",
                        description=desc,
                        destination=f"/docs/{slug}",
                        matched_reason=reason,
                        score=max(1.0, score - 5),
                    )
                )

        # 3. Workspaces (authorized only)
        for ws in workspaces:
            score, reason = _score_candidate(
                query_lower=q_low,
                tokens=tokens,
                expanded=expanded,
                title=ws.name,
                description=ws.description or "NEXORA Analytics Workspace",
                keywords=ws.slug,
            )
            if score > 0:
                candidates.append(
                    SearchResultItem(
                        id=str(ws.id),
                        type="workspace",
                        title=ws.name,
                        description=ws.description or "Authorized workspace",
                        destination="/app/settings/workspace",
                        workspace_id=ws.id,
                        workspace_name=ws.name,
                        matched_reason=reason,
                        score=score + (10 if ws.id == workspace_id else 0),
                        updated_at=ws.updated_at,
                    )
                )

        if ws_ids:
            # 4. Datasets (+ column names!)
            datasets = list(
                self.db.scalars(
                    select(Dataset)
                    .where(Dataset.workspace_id.in_(ws_ids))
                    .order_by(Dataset.created_at.desc())
                    .limit(100)
                ).all()
            )
            cleaned_ds_ids = set(
                self.db.scalars(
                    select(TransformationOperation.dataset_id).where(
                        TransformationOperation.workspace_id.in_(ws_ids)
                    )
                ).all()
            )
            missing_ds_ids = set(
                self.db.scalars(
                    select(DataQualityReport.dataset_id).where(
                        DataQualityReport.workspace_id.in_(ws_ids),
                        DataQualityReport.missing_pct > 0,
                    )
                ).all()
            )
            for ds in datasets:
                col_names = " ".join(
                    str(c.get("name", ""))
                    for c in (ds.schema_json or [])
                    if isinstance(c, dict)
                )
                desc = f"{ds.file_format.upper()} · {ds.row_count or 0:,} rows · {ds.column_count or 0} cols"
                score, reason = _score_candidate(
                    query_lower=q_low,
                    tokens=tokens,
                    expanded=expanded,
                    title=ds.name,
                    description=f"{desc} {ds.original_filename}",
                    keywords=col_names,
                )
                if intent == "latest_datasets":
                    score = max(score, 65.0)
                    reason = "Latest uploaded dataset"
                elif intent == "datasets_with_missing" and (
                    ds.id in missing_ds_ids
                    or (ds.profiling_summary or {}).get("total_missing", 0) > 0
                ):
                    score = max(score, 70.0)
                    reason = "Contains missing values"
                elif intent == "uncleaned_datasets" and ds.id not in cleaned_ds_ids:
                    score = max(score, 68.0)
                    reason = "Not yet cleaned"
                if score > 0:
                    if ds.workspace_id == workspace_id:
                        score += 12
                    if ctx.startswith("/app/datasets"):
                        score += 8
                    candidates.append(
                        SearchResultItem(
                            id=str(ds.id),
                            type="dataset",
                            title=ds.name,
                            description=desc,
                            destination=f"/app/datasets/{ds.id}",
                            workspace_id=ds.workspace_id,
                            workspace_name=ws_names.get(ds.workspace_id),
                            matched_reason=reason,
                            score=score,
                            updated_at=ds.updated_at,
                        )
                    )

            # 5. Pipelines
            pipelines = list(
                self.db.scalars(
                    select(PipelineWorkflow)
                    .where(PipelineWorkflow.workspace_id.in_(ws_ids))
                    .order_by(PipelineWorkflow.updated_at.desc())
                    .limit(50)
                ).all()
            )
            for pf in pipelines:
                score, reason = _score_candidate(
                    query_lower=q_low,
                    tokens=tokens,
                    expanded=expanded,
                    title=pf.name,
                    description=pf.description or "Visual DAG data pipeline",
                    keywords="pipeline workflow dag",
                )
                if score > 0:
                    candidates.append(
                        SearchResultItem(
                            id=str(pf.id),
                            type="pipeline",
                            title=pf.name,
                            description=pf.description or "Visual DAG data pipeline",
                            destination="/app/pipelines",
                            workspace_id=pf.workspace_id,
                            workspace_name=ws_names.get(pf.workspace_id),
                            matched_reason=reason,
                            score=score + (10 if pf.workspace_id == workspace_id else 0),
                            updated_at=pf.updated_at,
                        )
                    )

            # 6. Reports
            reports = list(
                self.db.scalars(
                    select(GeneratedReport)
                    .where(GeneratedReport.workspace_id.in_(ws_ids))
                    .order_by(GeneratedReport.created_at.desc())
                    .limit(50)
                ).all()
            )
            for rp in reports:
                desc = f"{rp.report_format.upper()} executive report"
                score, reason = _score_candidate(
                    query_lower=q_low,
                    tokens=tokens,
                    expanded=expanded,
                    title=rp.title,
                    description=desc,
                    keywords=f"report export {rp.report_format}",
                )
                if intent == "recent_reports":
                    score = max(score, 66.0)
                    reason = "Recent generated report"
                if score > 0:
                    candidates.append(
                        SearchResultItem(
                            id=str(rp.id),
                            type="report",
                            title=rp.title,
                            description=desc,
                            destination="/app/reports",
                            workspace_id=rp.workspace_id,
                            workspace_name=ws_names.get(rp.workspace_id),
                            matched_reason=reason,
                            score=score + (10 if rp.workspace_id == workspace_id else 0),
                            updated_at=rp.created_at,
                        )
                    )

            # 7. ML Models
            models = list(
                self.db.scalars(
                    select(MLModel)
                    .where(MLModel.workspace_id.in_(ws_ids))
                    .order_by(MLModel.created_at.desc())
                    .limit(50)
                ).all()
            )
            for ml in models:
                desc = f"{ml.algorithm} · Target: {ml.target_column}"
                score, reason = _score_candidate(
                    query_lower=q_low,
                    tokens=tokens,
                    expanded=expanded,
                    title=ml.name,
                    description=desc,
                    keywords=f"ml model {ml.task_type.value} {ml.algorithm}",
                )
                if score > 0:
                    candidates.append(
                        SearchResultItem(
                            id=str(ml.id),
                            type="ml_model",
                            title=ml.name,
                            description=desc,
                            destination="/app/ml",
                            workspace_id=ml.workspace_id,
                            workspace_name=ws_names.get(ml.workspace_id),
                            matched_reason=reason,
                            score=score + (10 if ml.workspace_id == workspace_id else 0),
                            updated_at=ml.created_at,
                        )
                    )

        # 8. Notifications (strictly current user only)
        notifs = list(
            self.db.scalars(
                select(Notification)
                .where(Notification.user_id == user.id)
                .order_by(Notification.created_at.desc())
                .limit(30)
            ).all()
        )
        for nf in notifs:
            score, reason = _score_candidate(
                query_lower=q_low,
                tokens=tokens,
                expanded=expanded,
                title=nf.title,
                description=nf.message,
                keywords=nf.category.value,
            )
            if score > 0:
                candidates.append(
                    SearchResultItem(
                        id=str(nf.id),
                        type="notification",
                        title=nf.title,
                        description=nf.message,
                        destination="/app/notifications",
                        workspace_id=nf.workspace_id,
                        workspace_name=ws_names.get(nf.workspace_id) if nf.workspace_id else None,
                        matched_reason=reason,
                        score=score,
                        updated_at=nf.created_at,
                    )
                )

        # Aggregate counts before type filtering
        counts_by_type: dict[str, int] = {}
        for item in candidates:
            counts_by_type[item.type] = counts_by_type.get(item.type, 0) + 1

        if resource_type and resource_type != "all":
            candidates = [c for c in candidates if c.type == resource_type]

        if sort == "recent":
            candidates.sort(
                key=lambda x: (
                    x.updated_at or datetime.min.replace(tzinfo=timezone.utc),
                    x.score,
                ),
                reverse=True,
            )
        else:
            candidates.sort(key=lambda x: x.score, reverse=True)

        total = len(candidates)
        start = (page - 1) * page_size
        paged = candidates[start : start + page_size]

        suggestions = expanded[:5] if expanded else ["clean data", "missing values", "charts", "workflow", "export"]

        return SearchResponse(
            query=q,
            detected_intent=intent,
            expanded_terms=expanded,
            suggestions=suggestions,
            results=paged,
            counts_by_type=counts_by_type,
            total=total,
            page=page,
            page_size=page_size,
        )

    def get_recommendations(
        self, *, user: User, workspace_id: uuid.UUID | None = None
    ) -> RecommendationsResponse:
        recent_searches = self.get_history(user=user, limit=6)
        _, ws_names = self._accessible_workspaces(user, workspace_id)
        ws_ids = [workspace_id] if workspace_id else list(ws_names.keys())

        recs: list[RecommendationItem] = []

        if ws_ids:
            latest_ds = self.db.scalar(
                select(Dataset)
                .where(Dataset.workspace_id.in_(ws_ids))
                .order_by(Dataset.created_at.desc())
                .limit(1)
            )
            if latest_ds:
                has_quality = (
                    self.db.scalar(
                        select(DataQualityReport.id)
                        .where(DataQualityReport.dataset_id == latest_ds.id)
                        .limit(1)
                    )
                    is not None
                )
                has_cleaning = (
                    self.db.scalar(
                        select(TransformationOperation.id)
                        .where(TransformationOperation.dataset_id == latest_ds.id)
                        .limit(1)
                    )
                    is not None
                )
                recs.append(
                    RecommendationItem(
                        id=f"rec-ds-{latest_ds.id}",
                        category="recent_resource",
                        title=f"Preview '{latest_ds.name}'",
                        description="Inspect schema, row counts, and sample values in your latest dataset.",
                        destination=f"/app/datasets/{latest_ds.id}",
                    )
                )
                if not has_quality:
                    recs.append(
                        RecommendationItem(
                            id=f"rec-qual-{latest_ds.id}",
                            category="next_step",
                            title=f"Check data quality for '{latest_ds.name}'",
                            description="Run 5-dimension completeness, uniqueness, and outlier scoring.",
                            destination="/app/quality",
                        )
                    )
                if not has_cleaning:
                    recs.append(
                        RecommendationItem(
                            id=f"rec-clean-{latest_ds.id}",
                            category="next_step",
                            title=f"Clean '{latest_ds.name}'",
                            description="Impute missing values or deduplicate rows before EDA & modeling.",
                            destination="/app/cleaning",
                        )
                    )

        if len(recs) < 4:
            recs.append(
                RecommendationItem(
                    id="rec-mod-eda",
                    category="module",
                    title="Exploratory Data Analysis",
                    description="Compute summary statistics, histograms, and correlation matrices.",
                    destination="/app/eda",
                )
            )
        recs.append(
            RecommendationItem(
                id="rec-academy-start",
                category="academy",
                title="NEXORA Academy: Getting Started",
                description="Follow step-by-step guides and interactive module tours.",
                destination="/app/academy/getting-started",
            )
        )

        return RecommendationsResponse(
            recent_searches=recent_searches,
            recommendations=recs[:6],
        )

    def record_search(
        self, *, user: User, payload: RecordSearchRequest
    ) -> SearchHistoryItem:
        q = payload.query.strip()
        row = SearchHistory(
            user_id=user.id,
            query=q,
            category=payload.category,
            selected_resource_type=payload.selected_resource_type,
            selected_resource_id=payload.selected_resource_id,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return SearchHistoryItem.model_validate(row)

    def get_history(self, *, user: User, limit: int = 8) -> list[SearchHistoryItem]:
        rows = list(
            self.db.scalars(
                select(SearchHistory)
                .where(SearchHistory.user_id == user.id)
                .order_by(SearchHistory.created_at.desc())
                .limit(30)
            ).all()
        )
        seen: set[str] = set()
        deduped: list[SearchHistoryItem] = []
        for row in rows:
            key = row.query.lower().strip()
            if key not in seen:
                seen.add(key)
                deduped.append(SearchHistoryItem.model_validate(row))
            if len(deduped) >= limit:
                break
        return deduped

    def clear_history(self, *, user: User) -> None:
        self.db.execute(delete(SearchHistory).where(SearchHistory.user_id == user.id))
        self.db.commit()

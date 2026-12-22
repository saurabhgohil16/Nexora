from datetime import datetime, timezone
import io
from pathlib import Path
from typing import Any
import uuid

from fastapi import HTTPException, status
import pandas as pd
from reportlab.graphics.charts.barcharts import HorizontalBarChart
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analytics.eda_engine import compute_eda_report
from app.models.activity_report import GeneratedReport
from app.models.cleaning import DataQualityReport
from app.models.dataset import Dataset, DatasetStatus
from app.models.ml_model import MLModel
from app.models.notification import NotificationCategory
from app.models.pipeline import PipelineExecution
from app.models.user import User
from app.models.visualization import SavedVisualization
from app.models.workspace import Workspace, WorkspaceRole
from app.services.activity_service import record_activity
from app.services.notification_service import emit_notification
from app.services.workspace_service import WorkspaceService


class ReportService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ws_service = WorkspaceService(db)

    def list_reports(
        self, *, user: User, workspace_id: uuid.UUID
    ) -> list[dict[str, Any]]:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        rows = list(
            self.db.scalars(
                select(GeneratedReport)
                .where(GeneratedReport.workspace_id == workspace_id)
                .order_by(GeneratedReport.created_at.desc())
            ).all()
        )
        return [
            {
                "id": str(r.id),
                "title": r.title,
                "report_format": r.report_format,
                "dataset_id": str(r.dataset_id) if r.dataset_id else None,
                "sections": r.sections,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]

    def _gather_report_context(
        self,
        *,
        workspace: Workspace,
        dataset_id: uuid.UUID | None,
        sections: dict[str, bool],
    ) -> dict[str, Any]:
        dataset: Dataset | None = None
        if dataset_id:
            dataset = self.db.scalar(
                select(Dataset).where(
                    Dataset.workspace_id == workspace.id,
                    Dataset.id == dataset_id,
                )
            )
            if not dataset:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Dataset not found in workspace",
                )

        quality: DataQualityReport | None = None
        eda: dict[str, Any] | None = None
        if dataset and dataset.status == DatasetStatus.READY:
            if sections.get("include_quality", True):
                quality = self.db.scalar(
                    select(DataQualityReport)
                    .where(DataQualityReport.dataset_id == dataset.id)
                    .order_by(DataQualityReport.created_at.desc())
                    .limit(1)
                )
            if sections.get("include_eda", True):
                eda = compute_eda_report(
                    Path(dataset.storage_path), dataset.file_format
                )

        visualizations = (
            list(
                self.db.scalars(
                    select(SavedVisualization)
                    .where(SavedVisualization.workspace_id == workspace.id)
                    .order_by(SavedVisualization.updated_at.desc())
                ).all()
            )
            if sections.get("include_visualizations", True)
            else []
        )

        executions = (
            list(
                self.db.scalars(
                    select(PipelineExecution)
                    .where(PipelineExecution.workspace_id == workspace.id)
                    .order_by(PipelineExecution.created_at.desc())
                    .limit(10)
                ).all()
            )
            if sections.get("include_pipelines", True)
            else []
        )

        models = (
            list(
                self.db.scalars(
                    select(MLModel)
                    .where(MLModel.workspace_id == workspace.id)
                    .order_by(MLModel.created_at.desc())
                    .limit(10)
                ).all()
            )
            if sections.get("include_ml", True)
            else []
        )

        return {
            "workspace": workspace,
            "dataset": dataset,
            "quality": quality,
            "eda": eda,
            "visualizations": visualizations,
            "executions": executions,
            "models": models,
        }

    def generate_report_bytes(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        title: str,
        report_format: str,
        dataset_id: uuid.UUID | None,
        sections: dict[str, bool],
    ) -> tuple[bytes, str, str]:
        workspace, _ = self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        ctx = self._gather_report_context(
            workspace=workspace, dataset_id=dataset_id, sections=sections
        )

        rec = GeneratedReport(
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            created_by_id=user.id,
            title=title.strip(),
            report_format=report_format.lower(),
            sections=sections,
        )
        self.db.add(rec)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="report_exported",
            description=f"Exported {report_format.upper()} report '{title}'",
            entity_id=str(rec.id),
            commit=False,
        )
        emit_notification(
            self.db,
            user_id=user.id,
            workspace_id=workspace_id,
            category=NotificationCategory.REPORT_GENERATED,
            title="Report generation completed",
            message=f"Generated {report_format.upper()} report '{title}'.",
            resource_type="report",
            resource_id=str(rec.id),
            dedupe_key=f"rep_{rec.id}",
            commit=False,
        )
        self.db.commit()

        slug = title.lower().replace(" ", "_")[:50] or "nexora_report"

        if report_format == "csv":
            rows = self._build_summary_rows(ctx)
            df = pd.DataFrame(rows)
            return df.to_csv(index=False).encode("utf-8"), f"{slug}.csv", "text/csv"

        if report_format == "xlsx":
            buf = io.BytesIO()
            with pd.ExcelWriter(buf, engine="openpyxl") as writer:
                pd.DataFrame(self._build_summary_rows(ctx)).to_excel(
                    writer, sheet_name="Summary", index=False
                )
                if ctx["eda"] and ctx["eda"]["numerical_stats"]:
                    pd.DataFrame(ctx["eda"]["numerical_stats"]).to_excel(
                        writer, sheet_name="EDA_Numerical", index=False
                    )
                if ctx["models"]:
                    pd.DataFrame(
                        [
                            {
                                "name": m.name,
                                "algorithm": m.algorithm,
                                "task_type": m.task_type.value,
                                "target": m.target_column,
                                "status": m.status.value,
                                **(m.metrics or {}),
                            }
                            for m in ctx["models"]
                        ]
                    ).to_excel(writer, sheet_name="ML_Models", index=False)
            return (
                buf.getvalue(),
                f"{slug}.xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )

        # Default: PDF
        pdf_bytes = self._render_pdf(title=title, ctx=ctx)
        return pdf_bytes, f"{slug}.pdf", "application/pdf"

    @staticmethod
    def _build_summary_rows(ctx: dict[str, Any]) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = [
            {"Section": "Workspace", "Metric": "Name", "Value": ctx["workspace"].name}
        ]
        if ctx["dataset"]:
            ds = ctx["dataset"]
            rows.extend(
                [
                    {"Section": "Dataset", "Metric": "Name", "Value": ds.name},
                    {"Section": "Dataset", "Metric": "Format", "Value": ds.file_format},
                    {"Section": "Dataset", "Metric": "Rows", "Value": ds.row_count},
                    {"Section": "Dataset", "Metric": "Columns", "Value": ds.column_count},
                ]
            )
        if ctx["quality"]:
            q = ctx["quality"]
            rows.extend(
                [
                    {"Section": "Quality", "Metric": "Overall Score", "Value": q.overall_score},
                    {"Section": "Quality", "Metric": "Completeness", "Value": q.completeness_score},
                    {"Section": "Quality", "Metric": "Uniqueness", "Value": q.uniqueness_score},
                    {"Section": "Quality", "Metric": "Outliers", "Value": q.outlier_count},
                ]
            )
        rows.append(
            {
                "Section": "Pipelines",
                "Metric": "Executions Included",
                "Value": len(ctx["executions"]),
            }
        )
        rows.append(
            {
                "Section": "ML Models",
                "Metric": "Models Included",
                "Value": len(ctx["models"]),
            }
        )
        return rows

    @staticmethod
    def _render_pdf(*, title: str, ctx: dict[str, Any]) -> bytes:
        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=letter,
            leftMargin=42,
            rightMargin=42,
            topMargin=42,
            bottomMargin=42,
        )
        styles = getSampleStyleSheet()
        h_style = ParagraphStyle(
            "NexoraHeading",
            parent=styles["Heading2"],
            textColor=colors.HexColor("#0D3B52"),
            spaceBefore=12,
            spaceAfter=6,
        )
        body = styles["BodyText"]

        story: list[Any] = []

        # NEXORA Branded Header Banner
        banner_table = Table(
            [
                [
                    Paragraph(
                        f"<b><font color='#FFFFFF' size='16'>NEXORA</font></b><br/>"
                        f"<font color='#CBD5E1' size='9'>Intelligent Data Analytics & Engineering Platform</font>",
                        body,
                    ),
                    Paragraph(
                        f"<font color='#5EEAD4' size='10'><b>ANALYTICAL REPORT</b></font><br/>"
                        f"<font color='#CBD5E1' size='8'>Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}</font>",
                        body,
                    ),
                ]
            ],
            colWidths=[340, 185],
        )
        banner_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0B3B49")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 14),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
                    ("LEFTPADDING", (0, 0), (-1, -1), 14),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ]
            )
        )
        story.append(banner_table)
        story.append(Spacer(1, 14))
        story.append(Paragraph(f"<b>{title}</b>", styles["Title"]))
        story.append(
            Paragraph(
                f"Workspace: <b>{ctx['workspace'].name}</b>",
                body,
            )
        )
        story.append(Spacer(1, 10))

        # Dataset Section
        if ctx["dataset"]:
            ds = ctx["dataset"]
            story.append(Paragraph("Dataset Overview", h_style))
            ds_tbl = Table(
                [
                    ["Dataset Name", ds.name, "Format", ds.file_format.upper()],
                    ["Rows", str(ds.row_count or 0), "Columns", str(ds.column_count or 0)],
                    ["Version", f"v{ds.current_version}", "Status", ds.status.value.upper()],
                ],
                colWidths=[110, 160, 95, 160],
            )
            ds_tbl.setStyle(
                TableStyle(
                    [
                        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F8FAFC")),
                        ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F8FAFC")),
                        ("FONTSIZE", (0, 0), (-1, -1), 9),
                        ("PADDING", (0, 0), (-1, -1), 6),
                    ]
                )
            )
            story.append(ds_tbl)

        # Quality Section + Embedded Vector Bar Chart
        if ctx["quality"]:
            q = ctx["quality"]
            story.append(Paragraph("Data Quality Assessment", h_style))
            story.append(
                Paragraph(
                    f"Overall Quality Score: <b>{q.overall_score}/100</b> | "
                    f"Missing: {q.missing_pct}% | Duplicates: {q.duplicate_pct}% | "
                    f"Outliers: {q.outlier_count}",
                    body,
                )
            )
            story.append(Spacer(1, 8))

            drawing = Drawing(420, 120)
            bc = HorizontalBarChart()
            bc.x = 110
            bc.y = 10
            bc.height = 95
            bc.width = 280
            bc.data = [
                [
                    q.type_correctness_score,
                    q.consistency_score,
                    q.validity_score,
                    q.uniqueness_score,
                    q.completeness_score,
                ]
            ]
            bc.categoryAxis.categoryNames = [
                "Type Correctness",
                "Consistency",
                "Validity",
                "Uniqueness",
                "Completeness",
            ]
            bc.valueAxis.valueMin = 0
            bc.valueAxis.valueMax = 100
            bc.bars[0].fillColor = colors.HexColor("#165E73")
            drawing.add(bc)
            story.append(drawing)

        # EDA Numerical Summary
        if ctx["eda"] and ctx["eda"]["numerical_stats"]:
            story.append(Paragraph("Exploratory Data Analysis (Numerical)", h_style))
            eda_rows = [["Column", "Mean", "Median", "Std Dev", "Min", "Max"]]
            for s in ctx["eda"]["numerical_stats"][:10]:
                eda_rows.append(
                    [
                        s["column"][:22],
                        str(s["mean"]),
                        str(s["median"]),
                        str(s["std_dev"]),
                        str(s["min"]),
                        str(s["max"]),
                    ]
                )
            eda_tbl = Table(eda_rows, colWidths=[125, 80, 80, 80, 80, 80])
            eda_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0D3B52")),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("PADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            story.append(eda_tbl)

        # Saved Visualizations
        if ctx["visualizations"]:
            story.append(Paragraph("Saved Visualizations", h_style))
            for v in ctx["visualizations"][:8]:
                story.append(
                    Paragraph(
                        f"• <b>{v.title}</b> ({v.chart_type.upper()})", body
                    )
                )

        # Pipeline Executions
        if ctx["executions"]:
            story.append(Paragraph("Pipeline Execution Summary", h_style))
            p_rows = [["Execution ID", "Status", "Duration (ms)", "Outputs"]]
            for e in ctx["executions"][:6]:
                p_rows.append(
                    [
                        str(e.id)[:8],
                        e.status.value.upper(),
                        str(e.duration_ms or 0),
                        str(len(e.output_dataset_ids)),
                    ]
                )
            p_tbl = Table(p_rows, colWidths=[130, 120, 130, 145])
            p_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#165E73")),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("PADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            story.append(p_tbl)

        # ML Models
        if ctx["models"]:
            story.append(Paragraph("Predictive ML Model Evaluations", h_style))
            m_rows = [["Model Name", "Algorithm", "Target", "Key Metric"]]
            for m in ctx["models"][:6]:
                metric_str = "N/A"
                if m.metrics:
                    metric_str = (
                        f"R2={m.metrics.get('r2_score')}"
                        if m.task_type.value == "regression"
                        else f"Acc={m.metrics.get('accuracy')}"
                    )
                m_rows.append([m.name[:24], m.algorithm, m.target_column, metric_str])
            m_tbl = Table(m_rows, colWidths=[140, 150, 115, 120])
            m_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0D3B52")),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("PADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            story.append(m_tbl)

        doc.build(story)
        return buf.getvalue()

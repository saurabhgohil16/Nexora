from datetime import datetime, timezone
import enum
import uuid

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, JSON, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PipelineExecutionStatus(str, enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class PipelineWorkflow(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Persisted visual data pipeline DAG definition."""

    __tablename__ = "pipeline_workflows"

    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    nodes: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    edges: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)


class PipelineExecution(Base, UUIDPrimaryKeyMixin):
    """Execution run record with topological plan, node statuses, logs, and outputs."""

    __tablename__ = "pipeline_executions"

    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    workflow_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("pipeline_workflows.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    triggered_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[PipelineExecutionStatus] = mapped_column(
        Enum(PipelineExecutionStatus, name="pipeline_execution_status_enum"),
        default=PipelineExecutionStatus.PENDING,
        nullable=False,
    )
    execution_plan: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list
    )
    node_statuses: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    logs: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    output_dataset_ids: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list
    )
    failed_node_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        nullable=False,
    )

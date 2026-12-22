import enum
import uuid

from sqlalchemy import Enum, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class MLTaskType(str, enum.Enum):
    REGRESSION = "regression"
    CLASSIFICATION = "classification"


class MLTrainingStatus(str, enum.Enum):
    PENDING = "pending"
    TRAINING = "training"
    READY = "ready"
    FAILED = "failed"


class MLModel(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Persisted Scikit-learn model metadata, metrics, and signed artifact path."""

    __tablename__ = "ml_models"

    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("datasets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    dataset_version: Mapped[int] = mapped_column(Integer, nullable=False)
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    task_type: Mapped[MLTaskType] = mapped_column(
        Enum(MLTaskType, name="ml_task_type_enum"),
        nullable=False,
    )
    algorithm: Mapped[str] = mapped_column(String(64), nullable=False)
    target_column: Mapped[str] = mapped_column(String(200), nullable=False)
    feature_columns: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    feature_schema: Mapped[list[dict]] = mapped_column(
        JSON, nullable=False, default=list
    )
    hyperparameters: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict
    )
    metrics: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[MLTrainingStatus] = mapped_column(
        Enum(MLTrainingStatus, name="ml_training_status_enum"),
        default=MLTrainingStatus.PENDING,
        nullable=False,
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    artifact_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    training_duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)

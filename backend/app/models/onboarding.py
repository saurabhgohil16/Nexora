from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, JSON, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class OnboardingProgress(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Per-user onboarding, guided tour, and Academy progress state."""

    __tablename__ = "onboarding_progress"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    welcome_completed: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    welcome_skipped: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    completed_tours: Mapped[list[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    tour_progress: Mapped[dict[str, int]] = mapped_column(
        JSON, default=dict, nullable=False
    )
    checklist_dismissed: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    last_academy_slug: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )
    last_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        nullable=False,
    )

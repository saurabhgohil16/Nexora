from datetime import datetime, timezone
import uuid

from sqlalchemy import DateTime, ForeignKey, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin


class SearchHistory(Base, UUIDPrimaryKeyMixin):
    """Per-user search history for smart suggestions and personalization."""

    __tablename__ = "search_history"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    query: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    selected_resource_type: Mapped[str | None] = mapped_column(
        String(40), nullable=True
    )
    selected_resource_id: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        index=True,
        nullable=False,
    )

from datetime import datetime, timezone
import math
import uuid

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.activity_report import GeneratedReport
from app.models.dataset import Dataset
from app.models.ml_model import MLModel
from app.models.notification import (
    ALL_NOTIFICATION_CATEGORIES,
    Notification,
    NotificationCategory,
    NotificationPreference,
)
from app.models.pipeline import PipelineExecution, PipelineWorkflow
from app.models.user import User
from app.models.workspace import WorkspaceMembership
from app.schemas.notification import (
    NotificationDestinationResponse,
    NotificationListResponse,
    NotificationPreferenceResponse,
    NotificationResponse,
)


def _default_prefs() -> dict[str, bool]:
    return {cat: True for cat in ALL_NOTIFICATION_CATEGORIES}


def emit_notification(
    db: Session,
    *,
    user_id: uuid.UUID | None,
    workspace_id: uuid.UUID | None,
    category: NotificationCategory,
    title: str,
    message: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    dedupe_key: str | None = None,
    commit: bool = True,
) -> Notification | None:
    """
    Create a persisted notification for a user if enabled in their preferences.
    Deduplicates on (user_id, dedupe_key) to prevent duplicates during Celery retries.
    """
    if not user_id:
        return None

    pref = db.scalar(
        select(NotificationPreference).where(
            NotificationPreference.user_id == user_id
        )
    )
    if pref and pref.enabled_categories.get(category.value) is False:
        return None

    if dedupe_key:
        existing = db.scalar(
            select(Notification).where(
                Notification.user_id == user_id,
                Notification.dedupe_key == dedupe_key,
            )
        )
        if existing:
            return existing

    notif = Notification(
        user_id=user_id,
        workspace_id=workspace_id,
        category=category,
        title=title[:200],
        message=message[:500],
        resource_type=resource_type,
        resource_id=resource_id,
        dedupe_key=dedupe_key,
    )
    db.add(notif)
    if commit:
        db.commit()
        db.refresh(notif)
    else:
        db.flush()
    return notif


class NotificationService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _get_owned_notification(
        self, user: User, notification_id: uuid.UUID
    ) -> Notification:
        notif = self.db.scalar(
            select(Notification).where(
                Notification.id == notification_id,
                Notification.user_id == user.id,
            )
        )
        if not notif:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found",
            )
        return notif

    def list_notifications(
        self,
        *,
        user: User,
        status_filter: str = "all",
        category: NotificationCategory | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> NotificationListResponse:
        filters = [Notification.user_id == user.id]
        if status_filter == "unread":
            filters.append(Notification.is_read.is_(False))
        elif status_filter == "read":
            filters.append(Notification.is_read.is_(True))
        if category:
            filters.append(Notification.category == category)

        total = int(
            self.db.scalar(select(func.count(Notification.id)).where(*filters))
            or 0
        )
        unread_count = self.get_unread_count(user)

        stmt = (
            select(Notification)
            .where(*filters)
            .order_by(Notification.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(self.db.scalars(stmt).all())
        total_pages = max(1, math.ceil(total / page_size)) if total else 1

        return NotificationListResponse(
            items=[NotificationResponse.model_validate(n) for n in items],
            total=total,
            unread_count=unread_count,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_unread_count(self, user: User) -> int:
        return int(
            self.db.scalar(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user.id,
                    Notification.is_read.is_(False),
                )
            )
            or 0
        )

    def mark_read(
        self, user: User, notification_id: uuid.UUID
    ) -> NotificationResponse:
        notif = self._get_owned_notification(user, notification_id)
        notif.is_read = True
        notif.read_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(notif)
        return NotificationResponse.model_validate(notif)

    def mark_unread(
        self, user: User, notification_id: uuid.UUID
    ) -> NotificationResponse:
        notif = self._get_owned_notification(user, notification_id)
        notif.is_read = False
        notif.read_at = None
        self.db.commit()
        self.db.refresh(notif)
        return NotificationResponse.model_validate(notif)

    def mark_all_read(self, user: User) -> int:
        now = datetime.now(timezone.utc)
        res = self.db.execute(
            update(Notification)
            .where(
                Notification.user_id == user.id,
                Notification.is_read.is_(False),
            )
            .values(is_read=True, read_at=now)
        )
        self.db.commit()
        return int(res.rowcount or 0)

    def delete_notification(
        self, user: User, notification_id: uuid.UUID
    ) -> None:
        notif = self._get_owned_notification(user, notification_id)
        self.db.delete(notif)
        self.db.commit()

    def resolve_destination(
        self, user: User, notification_id: uuid.UUID
    ) -> NotificationDestinationResponse:
        notif = self._get_owned_notification(user, notification_id)

        if notif.workspace_id:
            member = self.db.scalar(
                select(WorkspaceMembership).where(
                    WorkspaceMembership.workspace_id == notif.workspace_id,
                    WorkspaceMembership.user_id == user.id,
                )
            )
            if not member:
                return NotificationDestinationResponse(
                    valid=False,
                    destination_path="/app",
                    reason="You no longer have access to this workspace.",
                )

        rtype = notif.resource_type
        rid = notif.resource_id

        if rtype == "dataset" and rid:
            ds = self.db.get(Dataset, uuid.UUID(rid))
            if not ds:
                return NotificationDestinationResponse(
                    valid=False,
                    destination_path="/app/datasets",
                    reason="Referenced dataset no longer exists.",
                )
            return NotificationDestinationResponse(
                valid=True, destination_path=f"/app/datasets/{rid}"
            )

        if rtype == "cleaning" and rid:
            ds = self.db.get(Dataset, uuid.UUID(rid))
            return NotificationDestinationResponse(
                valid=Boolean(ds),
                destination_path="/app/cleaning",
                reason=None if ds else "Referenced dataset no longer exists.",
            )

        if rtype == "quality":
            return NotificationDestinationResponse(
                valid=True, destination_path="/app/quality"
            )

        if rtype == "pipeline":
            if rid:
                exe = self.db.get(PipelineExecution, uuid.UUID(rid))
                wf = (
                    self.db.get(PipelineWorkflow, uuid.UUID(rid))
                    if not exe
                    else exe
                )
                if not wf:
                    return NotificationDestinationResponse(
                        valid=False,
                        destination_path="/app/pipelines",
                        reason="Referenced pipeline no longer exists.",
                    )
            return NotificationDestinationResponse(
                valid=True, destination_path="/app/pipelines"
            )

        if rtype == "ml":
            if rid and not self.db.get(MLModel, uuid.UUID(rid)):
                return NotificationDestinationResponse(
                    valid=False,
                    destination_path="/app/ml",
                    reason="Referenced ML model no longer exists.",
                )
            return NotificationDestinationResponse(
                valid=True, destination_path="/app/ml"
            )

        if rtype == "report":
            if rid and not self.db.get(GeneratedReport, uuid.UUID(rid)):
                return NotificationDestinationResponse(
                    valid=False,
                    destination_path="/app/reports",
                    reason="Referenced report record no longer exists.",
                )
            return NotificationDestinationResponse(
                valid=True, destination_path="/app/reports"
            )

        if rtype == "workspace":
            return NotificationDestinationResponse(
                valid=True, destination_path="/app/settings"
            )

        return NotificationDestinationResponse(valid=True, destination_path="/app")

    def get_preferences(self, user: User) -> NotificationPreferenceResponse:
        pref = self.db.scalar(
            select(NotificationPreference).where(
                NotificationPreference.user_id == user.id
            )
        )
        merged = _default_prefs()
        if pref and pref.enabled_categories:
            for k, v in pref.enabled_categories.items():
                if k in merged:
                    merged[k] = bool(v)
        return NotificationPreferenceResponse(enabled_categories=merged)

    def update_preferences(
        self, user: User, enabled_categories: dict[str, bool]
    ) -> NotificationPreferenceResponse:
        merged = _default_prefs()
        for k, v in enabled_categories.items():
            if k in merged:
                merged[k] = bool(v)

        pref = self.db.scalar(
            select(NotificationPreference).where(
                NotificationPreference.user_id == user.id
            )
        )
        if not pref:
            pref = NotificationPreference(
                user_id=user.id, enabled_categories=merged
            )
            self.db.add(pref)
        else:
            pref.enabled_categories = merged

        self.db.commit()
        return NotificationPreferenceResponse(enabled_categories=merged)


def Boolean(obj: object) -> bool:
    return obj is not None

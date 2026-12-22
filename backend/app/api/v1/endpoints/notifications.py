import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.notification import NotificationCategory
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.notification import (
    NotificationDestinationResponse,
    NotificationFilterStatus,
    NotificationListResponse,
    NotificationPreferenceResponse,
    NotificationPreferenceUpdateRequest,
    NotificationResponse,
    UnreadCountResponse,
)
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get(
    "",
    response_model=NotificationListResponse,
    summary="List notifications for the authenticated user",
)
def list_notifications(
    status_filter: NotificationFilterStatus = Query(default="all", alias="status"),
    category: NotificationCategory | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListResponse:
    return NotificationService(db).list_notifications(
        user=current_user,
        status_filter=status_filter,
        category=category,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/unread-count",
    response_model=UnreadCountResponse,
    summary="Get unread notification count for the authenticated user",
)
def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnreadCountResponse:
    return UnreadCountResponse(
        unread_count=NotificationService(db).get_unread_count(current_user)
    )


@router.patch(
    "/read-all",
    response_model=MessageResponse,
    summary="Mark all notifications as read",
)
def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    updated = NotificationService(db).mark_all_read(current_user)
    return MessageResponse(message=f"Marked {updated} notifications as read")


@router.get(
    "/preferences",
    response_model=NotificationPreferenceResponse,
    summary="Get notification preferences for the authenticated user",
)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPreferenceResponse:
    return NotificationService(db).get_preferences(current_user)


@router.put(
    "/preferences",
    response_model=NotificationPreferenceResponse,
    summary="Update notification preferences for the authenticated user",
)
def update_preferences(
    payload: NotificationPreferenceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPreferenceResponse:
    return NotificationService(db).update_preferences(
        current_user, payload.enabled_categories
    )


@router.patch(
    "/{notification_id}/read",
    response_model=NotificationResponse,
    summary="Mark a single notification as read",
)
def mark_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    return NotificationService(db).mark_read(current_user, notification_id)


@router.patch(
    "/{notification_id}/unread",
    response_model=NotificationResponse,
    summary="Mark a single notification as unread",
)
def mark_unread(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    return NotificationService(db).mark_unread(current_user, notification_id)


@router.get(
    "/{notification_id}/resolve",
    response_model=NotificationDestinationResponse,
    summary="Validate resource existence and permissions for notification navigation",
)
def resolve_notification_destination(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationDestinationResponse:
    return NotificationService(db).resolve_destination(
        current_user, notification_id
    )


@router.delete(
    "/{notification_id}",
    response_model=MessageResponse,
    summary="Delete a notification",
)
def delete_notification(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    NotificationService(db).delete_notification(current_user, notification_id)
    return MessageResponse(message="Notification deleted")

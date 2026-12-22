import uuid

from sqlalchemy.orm import Session

from app.models.activity_report import WorkspaceActivity
from app.models.user import User


def record_activity(
    db: Session,
    *,
    workspace_id: uuid.UUID,
    user: User | None,
    action_type: str,
    description: str,
    entity_id: str | None = None,
    commit: bool = True,
) -> WorkspaceActivity:
    """Persist a workspace activity event."""
    activity = WorkspaceActivity(
        workspace_id=workspace_id,
        user_id=user.id if user else None,
        user_name=user.full_name if user else "System",
        action_type=action_type,
        description=description[:400],
        entity_id=entity_id,
    )
    db.add(activity)
    if commit:
        db.commit()
    else:
        db.flush()
    return activity

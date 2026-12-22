from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.core.security import hash_password
from app.models.admin import AdminAuditLog
from app.models.user import User


def bootstrap_super_admin(db: Session) -> bool:
    """
    Safely and idempotently initialize the predefined SUPER_ADMIN account from
    environment variables (`NEXORA_ADMIN_EMAIL` & `NEXORA_ADMIN_INITIAL_PASSWORD`).

    - Never creates an account with a default/hardcoded password.
    - Never resets an existing admin's password on application restart.
    - Never logs passwords or secrets.
    """
    email = (settings.NEXORA_ADMIN_EMAIL or "").strip().lower()
    password = settings.NEXORA_ADMIN_INITIAL_PASSWORD or ""

    if not email or not password:
        logger.warning(
            "Super Admin bootstrap skipped: set NEXORA_ADMIN_EMAIL and "
            "NEXORA_ADMIN_INITIAL_PASSWORD to initialize an administrator account."
        )
        return False

    if len(password) < 8:
        logger.warning(
            "Super Admin bootstrap skipped: NEXORA_ADMIN_INITIAL_PASSWORD must be "
            "at least 8 characters long."
        )
        return False

    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        if existing.system_role != "SUPER_ADMIN":
            existing.system_role = "SUPER_ADMIN"
            db.add(
                AdminAuditLog(
                    actor_user_id=None,
                    actor_email="system-bootstrap",
                    action="super_admin_role_ensured",
                    target_type="user",
                    target_id=str(existing.id),
                    outcome="success",
                    details={"email": email},
                )
            )
            db.commit()
            logger.info("Ensured SUPER_ADMIN role for existing account %s", email)
        else:
            logger.info("Super Admin account already initialized (%s)", email)
        return False

    admin = User(
        email=email,
        full_name=settings.NEXORA_ADMIN_NAME.strip() or "NEXORA Super Admin",
        hashed_password=hash_password(password),
        job_title="Platform Super Administrator",
        system_role="SUPER_ADMIN",
        is_active=True,
    )
    db.add(admin)
    db.flush()
    db.add(
        AdminAuditLog(
            actor_user_id=None,
            actor_email="system-bootstrap",
            action="super_admin_initialized",
            target_type="user",
            target_id=str(admin.id),
            outcome="success",
            details={"email": email},
        )
    )
    db.commit()
    logger.info("Initialized predefined SUPER_ADMIN account (%s)", email)
    return True

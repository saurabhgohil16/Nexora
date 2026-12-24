"""
Explicit, one-time, idempotent database initialization command for fresh
production deployments (e.g. an empty Render PostgreSQL database).

Usage:
    python -m app.core.init_db

- Creates any missing ORM tables via Base.metadata.create_all(bind=engine).
- Never drops, truncates, or resets existing tables or records.
- Bootstraps the first SUPER_ADMIN from NEXORA_ADMIN_EMAIL and
  NEXORA_ADMIN_INITIAL_PASSWORD safely and idempotently.
- Never prints secrets, passwords, or connection URLs.
"""

from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.core.admin_bootstrap import bootstrap_super_admin
from app.core.database import SessionLocal, check_db_connection, engine
from app.core.logging import logger
from app.models import Base  # noqa: F401 — registers all ORM models


def init_database(target_engine: Engine = engine, session_factory=SessionLocal) -> bool:
    """Create missing tables and idempotently bootstrap the first SUPER_ADMIN."""
    Base.metadata.create_all(bind=target_engine)
    logger.info("Verified/created all registered ORM tables (non-destructive).")
    with session_factory() as db:  # type: Session
        created = bootstrap_super_admin(db)
    if created:
        logger.info("Initial SUPER_ADMIN account created.")
    else:
        logger.info("SUPER_ADMIN bootstrap skipped or already exists.")
    return created


def main() -> None:
    ok, detail = check_db_connection()
    if not ok:
        raise SystemExit(f"Database connection check failed: {detail}")
    init_database()
    print("Database initialization complete.")


if __name__ == "__main__":
    main()

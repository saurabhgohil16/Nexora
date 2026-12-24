from sqlalchemy import create_engine, inspect, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, settings
from app.core.init_db import init_database
from app.models import Base
from app.models.user import User


def test_render_database_url_normalization() -> None:
    s1 = Settings(DATABASE_URL="postgres://u:p@host.render.com/db?sslmode=require")
    assert s1.sqlalchemy_database_url == "postgresql+psycopg://u:p@host.render.com/db?sslmode=require"

    s2 = Settings(DATABASE_URL="postgresql://u:p@host.render.com/db")
    assert s2.sqlalchemy_database_url == "postgresql+psycopg://u:p@host.render.com/db"

    s3 = Settings(DATABASE_URL="postgresql+psycopg://u:p@host.render.com/db")
    assert s3.sqlalchemy_database_url == "postgresql+psycopg://u:p@host.render.com/db"

    s4 = Settings(DATABASE_URL="sqlite+pysqlite:///:memory:")
    assert s4.sqlalchemy_database_url == "sqlite+pysqlite:///:memory:"


def test_init_database_is_idempotent_and_creates_all_tables(monkeypatch) -> None:
    eng = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    LocalSession = sessionmaker(autocommit=False, autoflush=False, bind=eng, class_=Session)

    monkeypatch.setattr(settings, "NEXORA_ADMIN_EMAIL", "owner@example.com")
    monkeypatch.setattr(settings, "NEXORA_ADMIN_INITIAL_PASSWORD", "StrongPass!123")
    monkeypatch.setattr(settings, "NEXORA_ADMIN_NAME", "Owner Admin")

    first = init_database(target_engine=eng, session_factory=LocalSession)
    assert first is True

    inspector = inspect(eng)
    table_names = set(inspector.get_table_names())
    assert set(Base.metadata.tables.keys()).issubset(table_names)

    # Repeat execution must NOT duplicate the admin or fail
    second = init_database(target_engine=eng, session_factory=LocalSession)
    assert second is False

    with LocalSession() as db:
        users = list(db.scalars(select(User)).all())
        assert len(users) == 1
        assert users[0].email == "owner@example.com"
        assert users[0].system_role == "SUPER_ADMIN"

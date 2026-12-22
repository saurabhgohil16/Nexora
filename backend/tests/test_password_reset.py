from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.endpoints import auth as auth_endpoint
from app.core.security import hash_password, hash_token, verify_password
from app.models.auth import PasswordResetToken, RefreshToken
from app.models.user import User
from app.services.email_service import EmailDeliveryError


def _make_user(db: Session, email: str = "resetuser@example.com", password: str = "OldPass!123") -> User:
    user = User(
        email=email,
        full_name="Reset User",
        hashed_password=hash_password(password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_forgot_password_generic_and_validation(client: TestClient, db_session: Session, monkeypatch) -> None:
    auth_endpoint._MEM_RATE_BUCKETS.clear()
    monkeypatch.setattr(auth_endpoint, "get_redis", lambda: None)

    # Invalid email rejected
    bad = client.post("/api/v1/auth/forgot-password", json={"email": "not-an-email"})
    assert bad.status_code == 422

    # Unknown email returns generic 200 and creates no token
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown.status_code == 200
    assert "If an account exists" in unknown.json()["message"]
    assert db_session.scalars(select(PasswordResetToken)).all() == []


def test_reset_token_lifecycle_invalidates_old_and_sessions(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    auth_endpoint._MEM_RATE_BUCKETS.clear()
    monkeypatch.setattr(auth_endpoint, "get_redis", lambda: None)

    user = _make_user(db_session)
    captured_tokens: list[str] = []

    def fake_send(*, to_email: str, reset_token: str) -> bool:
        assert to_email == user.email
        captured_tokens.append(reset_token)
        return True

    monkeypatch.setattr("app.services.auth_service.send_password_reset_email", fake_send)

    # Login to create an active refresh token
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": user.email, "password": "OldPass!123"},
    )
    assert login_res.status_code == 200
    old_refresh = login_res.json()["refresh_token"]

    # First reset request
    r1 = client.post("/api/v1/auth/forgot-password", json={"email": user.email})
    assert r1.status_code == 200
    assert len(captured_tokens) == 1
    first_token = captured_tokens[0]

    # Token is stored hashed, never raw
    stored = db_session.scalars(select(PasswordResetToken)).all()
    assert len(stored) == 1
    assert stored[0].token_hash == hash_token(first_token)
    assert stored[0].token_hash != first_token

    # Second reset request invalidates the first token
    r2 = client.post("/api/v1/auth/forgot-password", json={"email": user.email})
    assert r2.status_code == 200
    assert len(captured_tokens) == 2
    second_token = captured_tokens[1]

    v_old = client.post("/api/v1/auth/verify-reset-token", json={"token": first_token})
    assert v_old.status_code == 200
    assert v_old.json()["valid"] is False
    assert v_old.json()["status"] == "used"

    # Second token is valid
    v_new = client.post("/api/v1/auth/verify-reset-token", json={"token": second_token})
    assert v_new.status_code == 200
    assert v_new.json()["valid"] is True
    assert v_new.json()["status"] == "valid"

    # Reset password succeeds
    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": second_token, "new_password": "NewStrongPass!456"},
    )
    assert reset_res.status_code == 200

    # Reuse rejected
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"token": second_token, "new_password": "AnotherPass!789"},
    )
    assert reuse.status_code == 400

    # Old password rejected, new password works
    db_session.refresh(user)
    assert not verify_password("OldPass!123", user.hashed_password)
    assert verify_password("NewStrongPass!456", user.hashed_password)

    # Refresh token revoked
    rt = db_session.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(old_refresh)))
    assert rt is not None and rt.revoked_at is not None

    # Expired token reported as expired
    expired_raw = "expired-token-value-1234567890"
    db_session.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(expired_raw),
            expires_at=datetime.now(timezone.utc) - timedelta(minutes=5),
        )
    )
    db_session.commit()
    v_exp = client.post("/api/v1/auth/verify-reset-token", json={"token": expired_raw})
    assert v_exp.status_code == 200
    assert v_exp.json()["valid"] is False
    assert v_exp.json()["status"] == "expired"

    # Unknown token reported as invalid
    v_unk = client.post("/api/v1/auth/verify-reset-token", json={"token": "unknown-token-value-1234567890"})
    assert v_unk.status_code == 200
    assert v_unk.json()["valid"] is False
    assert v_unk.json()["status"] == "invalid"


def test_smtp_failure_returns_503_and_invalidates_token(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    auth_endpoint._MEM_RATE_BUCKETS.clear()
    monkeypatch.setattr(auth_endpoint, "get_redis", lambda: None)

    user = _make_user(db_session, email="smtpfail@example.com")

    def failing_send(*, to_email: str, reset_token: str) -> bool:
        raise EmailDeliveryError("SMTP unavailable")

    monkeypatch.setattr("app.services.auth_service.send_password_reset_email", failing_send)

    res = client.post("/api/v1/auth/forgot-password", json={"email": user.email})
    assert res.status_code == 503

    token_row = db_session.scalar(
        select(PasswordResetToken).where(PasswordResetToken.user_id == user.id)
    )
    assert token_row is not None and token_row.used_at is not None


def test_forgot_password_rate_limit(client: TestClient, monkeypatch) -> None:
    auth_endpoint._MEM_RATE_BUCKETS.clear()
    monkeypatch.setattr(auth_endpoint, "get_redis", lambda: None)

    for _ in range(5):
        res = client.post("/api/v1/auth/forgot-password", json={"email": "rl@example.com"})
        assert res.status_code == 200

    blocked = client.post("/api/v1/auth/forgot-password", json={"email": "rl@example.com"})
    assert blocked.status_code == 429

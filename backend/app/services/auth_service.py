from datetime import datetime, timedelta, timezone
import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPairResponse,
    UpdateProfileRequest,
    UserResponse,
    VerifyResetTokenResponse,
)
from app.services.email_service import EmailDeliveryError, send_password_reset_email
from app.services.workspace_service import WorkspaceService


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = UserRepository(db)

    def _issue_token_pair(
        self, user: User, *, family_id: uuid.UUID | None = None
    ) -> tuple[TokenPairResponse, uuid.UUID]:
        access_token = create_access_token(subject=str(user.id), email=user.email)
        raw_refresh = generate_opaque_token()
        token_family = family_id or uuid.uuid4()
        expires_at = datetime.now(timezone.utc) + timedelta(
            days=settings.REFRESH_TOKEN_EXPIRE_DAYS
        )
        record = self.repo.create_refresh_token(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            family_id=token_family,
            expires_at=expires_at,
        )
        return (
            TokenPairResponse(
                access_token=access_token,
                refresh_token=raw_refresh,
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                user=UserResponse.model_validate(user),
            ),
            record.id,
        )

    def register(self, payload: RegisterRequest) -> TokenPairResponse:
        existing = self.repo.get_by_email(payload.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )

        user = self.repo.create_user(
            email=payload.email,
            full_name=payload.full_name,
            hashed_password=hash_password(payload.password),
        )
        WorkspaceService(self.db).create_default_workspace(user)
        token_pair, _ = self._issue_token_pair(user)
        self.db.commit()
        self.db.refresh(user)
        token_pair.user = UserResponse.model_validate(user)
        logger.info("Registered new user account id=%s", user.id)
        return token_pair

    def login(self, payload: LoginRequest) -> TokenPairResponse:
        user = self.repo.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is inactive",
            )

        token_pair, _ = self._issue_token_pair(user)
        self.db.commit()
        return token_pair

    def refresh(self, refresh_token: str) -> TokenPairResponse:
        record = self.repo.get_refresh_token_by_hash(hash_token(refresh_token))
        if not record:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
            )

        # Reuse detection: if an already-revoked token is replayed, revoke the entire family
        if record.revoked_at is not None:
            self.repo.revoke_token_family(record.family_id)
            self.db.commit()
            logger.warning(
                "Refresh token reuse detected; revoked family=%s", record.family_id
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has been revoked",
            )

        if _as_utc(record.expires_at) <= datetime.now(timezone.utc):
            record.revoked_at = datetime.now(timezone.utc)
            self.db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has expired",
            )

        user = self.repo.get(record.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account unavailable",
            )

        new_pair, new_record_id = self._issue_token_pair(
            user, family_id=record.family_id
        )
        record.revoked_at = datetime.now(timezone.utc)
        record.replaced_by_id = new_record_id
        self.db.commit()
        return new_pair

    def logout(self, refresh_token: str) -> None:
        record = self.repo.get_refresh_token_by_hash(hash_token(refresh_token))
        if record and record.revoked_at is None:
            record.revoked_at = datetime.now(timezone.utc)
            self.db.commit()

    def update_profile(
        self, user: User, payload: UpdateProfileRequest
    ) -> UserResponse:
        if payload.full_name is not None:
            user.full_name = payload.full_name.strip()
        if payload.job_title is not None:
            user.job_title = payload.job_title.strip() or None
        self.db.commit()
        self.db.refresh(user)
        return UserResponse.model_validate(user)

    def change_password(self, user: User, payload: ChangePasswordRequest) -> None:
        if not verify_password(payload.current_password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        user.hashed_password = hash_password(payload.new_password)
        self.repo.revoke_all_user_refresh_tokens(user.id)
        self.db.commit()

    def request_password_reset(self, email: str) -> None:
        user = self.repo.get_by_email(email)
        if not user or not user.is_active:
            return

        # Invalidate any previously issued unused tokens for this user
        self.repo.invalidate_user_password_reset_tokens(user.id)

        raw_token = generate_opaque_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
        )
        record = self.repo.create_password_reset_token(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
        self.db.commit()

        try:
            send_password_reset_email(to_email=user.email, reset_token=raw_token)
        except EmailDeliveryError as exc:
            # Mark the newly issued token as unusable since delivery failed
            record.used_at = datetime.now(timezone.utc)
            self.db.commit()
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to send password reset email right now. Please try again later.",
            ) from exc

    def verify_reset_token(self, token: str) -> VerifyResetTokenResponse:
        record = self.repo.get_password_reset_by_hash(hash_token(token))
        if not record:
            return VerifyResetTokenResponse(
                valid=False,
                status="invalid",
                message="This password reset link is invalid.",
            )
        if record.used_at is not None:
            return VerifyResetTokenResponse(
                valid=False,
                status="used",
                message="This password reset link has already been used.",
            )
        if _as_utc(record.expires_at) <= datetime.now(timezone.utc):
            return VerifyResetTokenResponse(
                valid=False,
                status="expired",
                message="This password reset link has expired. Please request a new one.",
            )
        return VerifyResetTokenResponse(
            valid=True,
            status="valid",
            message="Reset link is valid.",
        )

    def reset_password(self, payload: ResetPasswordRequest) -> None:
        record = self.repo.get_password_reset_by_hash(hash_token(payload.token))
        now = datetime.now(timezone.utc)

        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid password reset token",
            )
        if record.used_at is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link has already been used",
            )
        if _as_utc(record.expires_at) <= now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link has expired",
            )

        user = self.repo.get(record.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User account unavailable",
            )

        user.hashed_password = hash_password(payload.new_password)
        record.used_at = now
        self.repo.invalidate_user_password_reset_tokens(user.id)
        self.repo.revoke_all_user_refresh_tokens(user.id)
        self.db.commit()

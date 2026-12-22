from collections import defaultdict
import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.redis import get_redis
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPairResponse,
    UpdateProfileRequest,
    UserResponse,
    VerifyResetTokenRequest,
    VerifyResetTokenResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])

_MEM_RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)


def _enforce_rate_limit(key: str, *, limit: int, window_sec: int) -> None:
    """Rate limit via Redis when available, falling back to process memory."""
    redis_client = get_redis()
    if redis_client is not None:
        try:
            count = redis_client.incr(key)
            if count == 1:
                redis_client.expire(key, window_sec)
            if count > limit:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait a few minutes and try again.",
                )
            return
        except HTTPException:
            raise
        except Exception:
            pass

    now = time.monotonic()
    bucket = [t for t in _MEM_RATE_BUCKETS[key] if now - t < window_sec]
    if len(bucket) >= limit:
        _MEM_RATE_BUCKETS[key] = bucket
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a few minutes and try again.",
        )
    bucket.append(now)
    _MEM_RATE_BUCKETS[key] = bucket


@router.post(
    "/register",
    response_model=TokenPairResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(
        f"rl:register:{client_ip}",
        limit=10,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    return AuthService(db).register(payload)


@router.post(
    "/login",
    response_model=TokenPairResponse,
    summary="Authenticate and issue access + refresh tokens",
)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(
        f"rl:login_ip:{client_ip}",
        limit=15,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    _enforce_rate_limit(
        f"rl:login_email:{payload.email.strip().lower()}",
        limit=10,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    return AuthService(db).login(payload)


@router.post(
    "/refresh",
    response_model=TokenPairResponse,
    summary="Rotate refresh token and issue new token pair",
)
def refresh_token(
    payload: RefreshRequest,
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    return AuthService(db).refresh(payload.refresh_token)


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Revoke refresh token session",
)
def logout(
    payload: LogoutRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    AuthService(db).logout(payload.refresh_token)
    return MessageResponse(message="Logged out successfully")


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current authenticated user",
)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch(
    "/me",
    response_model=UserResponse,
    summary="Update current user profile",
)
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    return AuthService(db).update_profile(current_user, payload)


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change password for authenticated user",
)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    AuthService(db).change_password(current_user, payload)
    return MessageResponse(message="Password updated successfully")


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request password reset email",
)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(
        f"rl:forgot:{client_ip}",
        limit=settings.PASSWORD_RESET_RATE_LIMIT,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    AuthService(db).request_password_reset(payload.email)
    return MessageResponse(
        message="If an account exists for this email address, password reset instructions will be sent."
    )


@router.post(
    "/verify-reset-token",
    response_model=VerifyResetTokenResponse,
    summary="Verify whether a password reset token is valid",
)
def verify_reset_token(
    payload: VerifyResetTokenRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> VerifyResetTokenResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(
        f"rl:verify_reset:{client_ip}",
        limit=settings.PASSWORD_RESET_VERIFY_RATE_LIMIT,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    return AuthService(db).verify_reset_token(payload.token)


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password with single-use token",
)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(
        f"rl:reset:{client_ip}",
        limit=settings.PASSWORD_RESET_VERIFY_RATE_LIMIT,
        window_sec=settings.PASSWORD_RESET_RATE_WINDOW_SEC,
    )
    AuthService(db).reset_password(payload)
    return MessageResponse(message="Password has been reset successfully. You can now sign in with your new password.")

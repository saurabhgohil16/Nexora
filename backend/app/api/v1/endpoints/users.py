from fastapi import APIRouter, Body, Depends, File, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    MessageResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.schemas.user_settings import (
    DeleteAccountRequest,
    SessionsListResponse,
    UserPreferences,
    UserPreferencesUpdateRequest,
)
from app.services.user_settings_service import UserSettingsService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserResponse, summary="Get current user profile")
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse, summary="Update current user profile")
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    return UserSettingsService(db).update_profile(current_user, payload)


@router.post(
    "/me/avatar",
    response_model=UserResponse,
    summary="Upload or replace profile avatar",
)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    return await UserSettingsService(db).upload_avatar(current_user, file)


@router.get("/me/avatar", summary="Fetch current user avatar image")
def get_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    path, media_type = UserSettingsService(db).get_avatar_file(current_user)
    return FileResponse(path=path, media_type=media_type)


@router.delete(
    "/me/avatar",
    response_model=UserResponse,
    summary="Remove current user avatar",
)
def delete_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    return UserSettingsService(db).delete_avatar(current_user)


@router.patch(
    "/me/password",
    response_model=MessageResponse,
    summary="Change current user password",
)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    UserSettingsService(db).change_password(current_user, payload)
    return MessageResponse(message="Password updated successfully")


@router.get(
    "/me/sessions",
    response_model=SessionsListResponse,
    summary="List active refresh token sessions",
)
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SessionsListResponse:
    return UserSettingsService(db).list_active_sessions(current_user)


@router.post(
    "/me/logout-all",
    response_model=MessageResponse,
    summary="Revoke all active sessions for the current user",
)
def logout_all_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    UserSettingsService(db).logout_all_sessions(current_user)
    return MessageResponse(message="All active sessions have been signed out")


@router.get(
    "/me/preferences",
    response_model=UserPreferences,
    summary="Get current user preferences",
)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferences:
    return UserSettingsService(db).get_preferences(current_user)


@router.patch(
    "/me/preferences",
    response_model=UserPreferences,
    summary="Update current user preferences",
)
def update_preferences(
    payload: UserPreferencesUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferences:
    return UserSettingsService(db).update_preferences(current_user, payload)


@router.delete(
    "/me",
    response_model=MessageResponse,
    summary="Delete current user account",
)
def delete_account(
    payload: DeleteAccountRequest = Body(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    UserSettingsService(db).delete_account(current_user, payload)
    return MessageResponse(message="Account deleted permanently")

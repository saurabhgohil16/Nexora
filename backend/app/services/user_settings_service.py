from datetime import datetime, timezone
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models.auth import RefreshToken
from app.models.notification import NotificationCategory
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceRole
from app.repositories.user_repository import UserRepository
from app.repositories.workspace_repository import WorkspaceRepository
from app.schemas.auth import ChangePasswordRequest, UpdateProfileRequest, UserResponse
from app.schemas.user_settings import (
    ActiveSessionResponse,
    DeleteAccountRequest,
    SessionsListResponse,
    UserPreferences,
    UserPreferencesUpdateRequest,
)
from app.services.notification_service import emit_notification

ALLOWED_AVATAR_TYPES: dict[str, tuple[str, str]] = {
    "png": ("png", "image/png"),
    "jpeg": ("jpg", "image/jpeg"),
    "webp": ("webp", "image/webp"),
}


def _detect_image_type(header: bytes) -> str | None:
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if header.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "webp"
    return None


class UserSettingsService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.settings = get_settings()
        self.user_repo = UserRepository(db)
        self.workspace_repo = WorkspaceRepository(db)

    def _avatar_dir(self) -> Path:
        directory = Path(self.settings.AVATAR_STORAGE_DIR).resolve()
        directory.mkdir(parents=True, exist_ok=True)
        return directory

    def _remove_avatar_file(self, filename: str | None) -> None:
        if not filename:
            return
        avatar_dir = self._avatar_dir()
        target = (avatar_dir / filename).resolve()
        if target.parent == avatar_dir and target.is_file():
            target.unlink(missing_ok=True)

    def get_profile(self, user: User) -> UserResponse:
        return UserResponse.model_validate(user)

    def update_profile(self, user: User, payload: UpdateProfileRequest) -> UserResponse:
        if payload.full_name is not None:
            cleaned = payload.full_name.strip()
            if len(cleaned) < 2:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Full name must be at least 2 characters",
                )
            user.full_name = cleaned
        if payload.job_title is not None:
            user.job_title = payload.job_title.strip() or None
        self.db.commit()
        self.db.refresh(user)
        return UserResponse.model_validate(user)

    async def upload_avatar(self, user: User, file: UploadFile) -> UserResponse:
        max_bytes = self.settings.AVATAR_MAX_SIZE_MB * 1024 * 1024
        content = await file.read(max_bytes + 1)
        if not content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty",
            )
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"Profile image must be {self.settings.AVATAR_MAX_SIZE_MB} MB or smaller",
            )

        detected = _detect_image_type(content[:16])
        if detected is None or detected not in ALLOWED_AVATAR_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Please upload a PNG, JPEG, or WEBP image.",
            )

        ext, _ = ALLOWED_AVATAR_TYPES[detected]
        filename = f"{user.id}_{uuid.uuid4().hex}.{ext}"
        avatar_dir = self._avatar_dir()
        destination = (avatar_dir / filename).resolve()
        if destination.parent != avatar_dir:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid avatar destination path",
            )

        old_filename = user.avatar_filename
        destination.write_bytes(content)
        user.avatar_filename = filename
        self.db.commit()
        self.db.refresh(user)

        if old_filename and old_filename != filename:
            self._remove_avatar_file(old_filename)

        return UserResponse.model_validate(user)

    def get_avatar_file(self, user: User) -> tuple[Path, str]:
        if not user.avatar_filename:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile image not found",
            )
        avatar_dir = self._avatar_dir()
        target = (avatar_dir / user.avatar_filename).resolve()
        if target.parent != avatar_dir or not target.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile image not found",
            )
        suffix = target.suffix.lower().lstrip(".")
        media_type = {
            "png": "image/png",
            "jpg": "image/jpeg",
            "jpeg": "image/jpeg",
            "webp": "image/webp",
        }.get(suffix, "application/octet-stream")
        return target, media_type

    def delete_avatar(self, user: User) -> UserResponse:
        old_filename = user.avatar_filename
        user.avatar_filename = None
        self.db.commit()
        self.db.refresh(user)
        self._remove_avatar_file(old_filename)
        return UserResponse.model_validate(user)

    def change_password(self, user: User, payload: ChangePasswordRequest) -> None:
        if not verify_password(payload.current_password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        if payload.current_password == payload.new_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="New password must differ from the current password",
            )
        user.hashed_password = hash_password(payload.new_password)
        self.user_repo.revoke_all_user_refresh_tokens(user.id)
        self.db.commit()

        emit_notification(
            self.db,
            user_id=user.id,
            workspace_id=None,
            category=NotificationCategory.WORKSPACE_EVENT,
            title="Password updated",
            message="Your account password was changed and active refresh sessions were revoked.",
            resource_type="settings",
        )

    def list_active_sessions(self, user: User) -> SessionsListResponse:
        now = datetime.now(timezone.utc)
        stmt = (
            select(RefreshToken)
            .where(
                RefreshToken.user_id == user.id,
                RefreshToken.revoked_at.is_(None),
                RefreshToken.expires_at > now,
            )
            .order_by(RefreshToken.created_at.desc())
        )
        rows = list(self.db.scalars(stmt).all())
        sessions = [
            ActiveSessionResponse(
                family_id=row.family_id,
                created_at=row.created_at,
                expires_at=row.expires_at,
            )
            for row in rows
        ]
        return SessionsListResponse(
            active_session_count=len(sessions),
            sessions=sessions,
        )

    def logout_all_sessions(self, user: User) -> None:
        self.user_repo.revoke_all_user_refresh_tokens(user.id)
        self.db.commit()

    def get_preferences(self, user: User) -> UserPreferences:
        raw = dict(user.preferences or {})
        default_ws = raw.get("default_workspace_id")
        if default_ws is not None:
            try:
                ws_uuid = uuid.UUID(str(default_ws))
                if not self.workspace_repo.get_membership(ws_uuid, user.id):
                    raw["default_workspace_id"] = None
            except ValueError:
                raw["default_workspace_id"] = None
        return UserPreferences.model_validate(raw)

    def update_preferences(
        self, user: User, payload: UserPreferencesUpdateRequest
    ) -> UserPreferences:
        current = self.get_preferences(user).model_dump(mode="json")

        if payload.theme is not None:
            current["theme"] = payload.theme

        if payload.clear_default_workspace:
            current["default_workspace_id"] = None
        elif payload.default_workspace_id is not None:
            membership = self.workspace_repo.get_membership(
                payload.default_workspace_id, user.id
            )
            if not membership:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have access to the selected default workspace",
                )
            current["default_workspace_id"] = str(payload.default_workspace_id)

        if payload.compact_dashboard is not None:
            current["compact_dashboard"] = payload.compact_dashboard

        if payload.default_landing_route is not None:
            current["default_landing_route"] = payload.default_landing_route

        user.preferences = current
        self.db.commit()
        self.db.refresh(user)
        return UserPreferences.model_validate(current)

    def delete_account(self, user: User, payload: DeleteAccountRequest) -> None:
        if not verify_password(payload.current_password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )

        avatar_filename = user.avatar_filename
        owned_workspaces = list(
            self.db.scalars(
                select(Workspace).where(Workspace.owner_id == user.id)
            ).all()
        )
        for ws in owned_workspaces:
            self.db.delete(ws)

        self.db.delete(user)
        self.db.commit()
        self._remove_avatar_file(avatar_filename)

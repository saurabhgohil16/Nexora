import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.onboarding import (
    OnboardingProgressUpdateRequest,
    OnboardingStatusResponse,
)
from app.services.onboarding_service import OnboardingService

router = APIRouter(prefix="/onboarding", tags=["Onboarding & Academy"])


@router.get(
    "",
    response_model=OnboardingStatusResponse,
    summary="Get current user onboarding progress and computed checklist",
)
def get_onboarding_status(
    workspace_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingStatusResponse:
    return OnboardingService(db).get_status(current_user, workspace_id)


@router.patch(
    "/progress",
    response_model=OnboardingStatusResponse,
    summary="Update current user onboarding and tour progress",
)
def update_onboarding_progress(
    payload: OnboardingProgressUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingStatusResponse:
    return OnboardingService(db).update_progress(current_user, payload)


@router.post(
    "/reset-tours",
    response_model=OnboardingStatusResponse,
    summary="Reset completed tours for replay",
)
def reset_onboarding_tours(
    workspace_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingStatusResponse:
    return OnboardingService(db).reset_tours(current_user, workspace_id)

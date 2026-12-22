import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.search import (
    RecommendationsResponse,
    RecordSearchRequest,
    SearchHistoryItem,
    SearchResponse,
)
from app.services.search_service import SearchService

router = APIRouter(prefix="/search", tags=["Smart Search & Recommendations"])


@router.get("", response_model=SearchResponse, summary="Global smart search")
def global_search(
    q: str = Query(default="", max_length=200),
    type: str | None = Query(default=None),
    sort: str = Query(default="relevance", pattern="^(relevance|recent)$"),
    workspace_id: uuid.UUID | None = Query(default=None),
    context_path: str | None = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SearchResponse:
    return SearchService(db).search(
        user=current_user,
        query=q,
        resource_type=type,
        sort=sort,
        workspace_id=workspace_id,
        context_path=context_path,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/recommendations",
    response_model=RecommendationsResponse,
    summary="Context-aware search recommendations and recent queries",
)
def search_recommendations(
    workspace_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecommendationsResponse:
    return SearchService(db).get_recommendations(
        user=current_user,
        workspace_id=workspace_id,
    )


@router.get(
    "/history",
    response_model=list[SearchHistoryItem],
    summary="Get current user search history",
)
def get_search_history(
    limit: int = Query(default=8, ge=1, le=30),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SearchHistoryItem]:
    return SearchService(db).get_history(user=current_user, limit=limit)


@router.post(
    "/history",
    response_model=SearchHistoryItem,
    summary="Record a user search query",
)
def record_search_history(
    payload: RecordSearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SearchHistoryItem:
    return SearchService(db).record_search(user=current_user, payload=payload)


@router.delete(
    "/history",
    response_model=MessageResponse,
    summary="Clear current user search history",
)
def clear_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    SearchService(db).clear_history(user=current_user)
    return MessageResponse(message="Search history cleared")

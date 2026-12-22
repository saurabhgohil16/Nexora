from typing import Any
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.visualization import (
    ChartPreviewRequest,
    SavedVisualizationResponse,
    VisualizationCreateRequest,
    VisualizationUpdateRequest,
)
from app.services.eda_visualization_service import EdaVisualizationService

router = APIRouter(
    prefix="/workspaces/{workspace_id}",
    tags=["EDA & Visualization Studio"],
)


@router.get(
    "/datasets/{dataset_id}/eda",
    summary="Compute full Exploratory Data Analysis report for a dataset",
)
def get_dataset_eda(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return EdaVisualizationService(db).get_eda(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )


@router.post(
    "/visualizations/preview",
    summary="Validate chart configuration and preview aggregated chart data",
)
def preview_visualization(
    workspace_id: uuid.UUID,
    payload: ChartPreviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return EdaVisualizationService(db).preview_chart(
        user=current_user,
        workspace_id=workspace_id,
        payload=payload,
    )


@router.get(
    "/visualizations",
    response_model=list[SavedVisualizationResponse],
    summary="List saved visualizations in workspace",
)
def list_visualizations(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavedVisualizationResponse]:
    return EdaVisualizationService(db).list_visualizations(
        user=current_user,
        workspace_id=workspace_id,
    )


@router.post(
    "/visualizations",
    response_model=SavedVisualizationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create and save a visualization configuration",
)
def create_visualization(
    workspace_id: uuid.UUID,
    payload: VisualizationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedVisualizationResponse:
    return EdaVisualizationService(db).create_visualization(
        user=current_user,
        workspace_id=workspace_id,
        payload=payload,
    )


@router.patch(
    "/visualizations/{viz_id}",
    response_model=SavedVisualizationResponse,
    summary="Rename or edit a saved visualization",
)
def update_visualization(
    workspace_id: uuid.UUID,
    viz_id: uuid.UUID,
    payload: VisualizationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedVisualizationResponse:
    return EdaVisualizationService(db).update_visualization(
        user=current_user,
        workspace_id=workspace_id,
        viz_id=viz_id,
        payload=payload,
    )


@router.delete(
    "/visualizations/{viz_id}",
    response_model=MessageResponse,
    summary="Delete a saved visualization",
)
def delete_visualization(
    workspace_id: uuid.UUID,
    viz_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    EdaVisualizationService(db).delete_visualization(
        user=current_user,
        workspace_id=workspace_id,
        viz_id=viz_id,
    )
    return MessageResponse(message="Visualization deleted successfully")


@router.get(
    "/visualizations/{viz_id}/data",
    summary="Execute a saved visualization and return live chart data",
)
def get_visualization_data(
    workspace_id: uuid.UUID,
    viz_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return EdaVisualizationService(db).get_visualization_data(
        user=current_user,
        workspace_id=workspace_id,
        viz_id=viz_id,
    )

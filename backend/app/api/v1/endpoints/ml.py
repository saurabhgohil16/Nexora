import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.ml import (
    MLModelResponse,
    MLPredictRequest,
    MLPredictResponse,
    MLTrainRequest,
)
from app.services.ml_service import MLService

router = APIRouter(
    prefix="/workspaces/{workspace_id}/ml",
    tags=["Predictive Analytics & ML"],
)


@router.get(
    "/models",
    response_model=list[MLModelResponse],
    summary="List trained ML models and experiment history",
)
def list_models(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MLModelResponse]:
    return MLService(db).list_models(
        user=current_user, workspace_id=workspace_id
    )


@router.post(
    "/models/train",
    response_model=MLModelResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Train and evaluate a Scikit-learn model",
)
def train_model(
    workspace_id: uuid.UUID,
    payload: MLTrainRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MLModelResponse:
    return MLService(db).train_model(
        user=current_user, workspace_id=workspace_id, payload=payload
    )


@router.get(
    "/models/{model_id}",
    response_model=MLModelResponse,
    summary="Get trained model details and evaluation metrics",
)
def get_model(
    workspace_id: uuid.UUID,
    model_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MLModelResponse:
    return MLService(db).get_model(
        user=current_user, workspace_id=workspace_id, model_id=model_id
    )


@router.post(
    "/models/{model_id}/predict",
    response_model=MLPredictResponse,
    summary="Generate predictions using a trained model",
)
def predict(
    workspace_id: uuid.UUID,
    model_id: uuid.UUID,
    payload: MLPredictRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MLPredictResponse:
    return MLService(db).predict(
        user=current_user,
        workspace_id=workspace_id,
        model_id=model_id,
        payload=payload,
    )


@router.delete(
    "/models/{model_id}",
    response_model=MessageResponse,
    summary="Delete a trained model and its artifacts",
)
def delete_model(
    workspace_id: uuid.UUID,
    model_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    MLService(db).delete_model(
        user=current_user, workspace_id=workspace_id, model_id=model_id
    )
    return MessageResponse(message="Model deleted successfully")

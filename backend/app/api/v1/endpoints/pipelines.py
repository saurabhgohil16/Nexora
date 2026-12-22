import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.pipeline import (
    PipelineExecutionResponse,
    PipelineValidationResponse,
    PipelineWorkflowCreateRequest,
    PipelineWorkflowResponse,
    PipelineWorkflowUpdateRequest,
)
from app.services.pipeline_service import PipelineService

router = APIRouter(
    prefix="/workspaces/{workspace_id}/pipelines",
    tags=["Visual Data Pipelines"],
)


@router.get(
    "",
    response_model=list[PipelineWorkflowResponse],
    summary="List pipeline workflows in a workspace",
)
def list_pipelines(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PipelineWorkflowResponse]:
    return PipelineService(db).list_workflows(
        user=current_user, workspace_id=workspace_id
    )


@router.post(
    "",
    response_model=PipelineWorkflowResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create and save a pipeline workflow",
)
def create_pipeline(
    workspace_id: uuid.UUID,
    payload: PipelineWorkflowCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineWorkflowResponse:
    return PipelineService(db).create_workflow(
        user=current_user, workspace_id=workspace_id, payload=payload
    )


@router.get(
    "/{workflow_id}",
    response_model=PipelineWorkflowResponse,
    summary="Get pipeline workflow definition",
)
def get_pipeline(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineWorkflowResponse:
    return PipelineService(db).get_workflow(
        user=current_user, workspace_id=workspace_id, workflow_id=workflow_id
    )


@router.patch(
    "/{workflow_id}",
    response_model=PipelineWorkflowResponse,
    summary="Update a saved pipeline workflow",
)
def update_pipeline(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    payload: PipelineWorkflowUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineWorkflowResponse:
    return PipelineService(db).update_workflow(
        user=current_user,
        workspace_id=workspace_id,
        workflow_id=workflow_id,
        payload=payload,
    )


@router.delete(
    "/{workflow_id}",
    response_model=MessageResponse,
    summary="Delete a pipeline workflow",
)
def delete_pipeline(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    PipelineService(db).delete_workflow(
        user=current_user, workspace_id=workspace_id, workflow_id=workflow_id
    )
    return MessageResponse(message="Pipeline workflow deleted")


@router.post(
    "/{workflow_id}/validate",
    response_model=PipelineValidationResponse,
    summary="Validate pipeline DAG structure and return topological plan",
)
def validate_pipeline(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineValidationResponse:
    return PipelineService(db).validate_workflow(
        user=current_user, workspace_id=workspace_id, workflow_id=workflow_id
    )


@router.post(
    "/{workflow_id}/execute",
    response_model=PipelineExecutionResponse,
    summary="Validate and execute a pipeline workflow",
)
def execute_pipeline(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineExecutionResponse:
    return PipelineService(db).execute_workflow(
        user=current_user, workspace_id=workspace_id, workflow_id=workflow_id
    )


@router.get(
    "/{workflow_id}/executions",
    response_model=list[PipelineExecutionResponse],
    summary="List execution history for a workflow",
)
def list_pipeline_executions(
    workspace_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PipelineExecutionResponse]:
    return PipelineService(db).list_executions(
        user=current_user, workspace_id=workspace_id, workflow_id=workflow_id
    )


@router.get(
    "/executions/{execution_id}",
    response_model=PipelineExecutionResponse,
    summary="Get execution status, node statuses, and logs",
)
def get_pipeline_execution(
    workspace_id: uuid.UUID,
    execution_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineExecutionResponse:
    return PipelineService(db).get_execution(
        user=current_user, workspace_id=workspace_id, execution_id=execution_id
    )


@router.post(
    "/executions/{execution_id}/retry",
    response_model=PipelineExecutionResponse,
    summary="Retry a failed pipeline execution",
)
def retry_pipeline_execution(
    workspace_id: uuid.UUID,
    execution_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PipelineExecutionResponse:
    return PipelineService(db).retry_execution(
        user=current_user, workspace_id=workspace_id, execution_id=execution_id
    )

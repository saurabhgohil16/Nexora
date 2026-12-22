import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analytics.pipeline_engine import (
    PipelineValidationError,
    validate_pipeline_graph,
)
from app.core.redis import check_redis_connection
from app.models.pipeline import (
    PipelineExecution,
    PipelineExecutionStatus,
    PipelineWorkflow,
)
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.schemas.pipeline import (
    PipelineExecutionResponse,
    PipelineValidationResponse,
    PipelineWorkflowCreateRequest,
    PipelineWorkflowResponse,
    PipelineWorkflowUpdateRequest,
)
from app.services.activity_service import record_activity
from app.services.workspace_service import WorkspaceService
from app.tasks.pipeline_tasks import execute_pipeline_task, run_pipeline_execution


class PipelineService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ws_service = WorkspaceService(db)

    def _get_workflow(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        workflow_id: uuid.UUID,
        min_role: WorkspaceRole,
    ) -> PipelineWorkflow:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        stmt = select(PipelineWorkflow).where(
            PipelineWorkflow.workspace_id == workspace_id,
            PipelineWorkflow.id == workflow_id,
        )
        wf = self.db.scalar(stmt)
        if not wf:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pipeline workflow not found",
            )
        return wf

    def list_workflows(
        self, *, user: User, workspace_id: uuid.UUID
    ) -> list[PipelineWorkflowResponse]:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(PipelineWorkflow)
            .where(PipelineWorkflow.workspace_id == workspace_id)
            .order_by(PipelineWorkflow.updated_at.desc())
        )
        items = list(self.db.scalars(stmt).all())
        return [PipelineWorkflowResponse.model_validate(w) for w in items]

    def create_workflow(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        payload: PipelineWorkflowCreateRequest,
    ) -> PipelineWorkflowResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.EDITOR,
        )
        wf = PipelineWorkflow(
            workspace_id=workspace_id,
            created_by_id=user.id,
            name=payload.name.strip(),
            description=payload.description.strip() if payload.description else None,
            nodes=payload.nodes,
            edges=payload.edges,
        )
        self.db.add(wf)
        self.db.commit()
        self.db.refresh(wf)
        return PipelineWorkflowResponse.model_validate(wf)

    def get_workflow(
        self, *, user: User, workspace_id: uuid.UUID, workflow_id: uuid.UUID
    ) -> PipelineWorkflowResponse:
        wf = self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.VIEWER,
        )
        return PipelineWorkflowResponse.model_validate(wf)

    def update_workflow(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        workflow_id: uuid.UUID,
        payload: PipelineWorkflowUpdateRequest,
    ) -> PipelineWorkflowResponse:
        wf = self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.EDITOR,
        )
        if payload.name is not None:
            wf.name = payload.name.strip()
        if payload.description is not None:
            wf.description = payload.description.strip() or None
        if payload.nodes is not None:
            wf.nodes = payload.nodes
        if payload.edges is not None:
            wf.edges = payload.edges
        self.db.commit()
        self.db.refresh(wf)
        return PipelineWorkflowResponse.model_validate(wf)

    def delete_workflow(
        self, *, user: User, workspace_id: uuid.UUID, workflow_id: uuid.UUID
    ) -> None:
        wf = self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.EDITOR,
        )
        self.db.delete(wf)
        self.db.commit()

    def validate_workflow(
        self, *, user: User, workspace_id: uuid.UUID, workflow_id: uuid.UUID
    ) -> PipelineValidationResponse:
        wf = self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.VIEWER,
        )
        try:
            plan = validate_pipeline_graph(wf.nodes, wf.edges)
            return PipelineValidationResponse(
                valid=True,
                execution_plan=plan,
                message=f"Valid DAG with {len(plan)} ordered nodes.",
            )
        except PipelineValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

    def execute_workflow(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        workflow_id: uuid.UUID,
        use_async: bool = True,
    ) -> PipelineExecutionResponse:
        wf = self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.EDITOR,
        )
        try:
            plan = validate_pipeline_graph(wf.nodes, wf.edges)
        except PipelineValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        execution = PipelineExecution(
            workspace_id=workspace_id,
            workflow_id=wf.id,
            triggered_by_id=user.id,
            status=PipelineExecutionStatus.PENDING,
            execution_plan=plan,
        )
        self.db.add(execution)
        self.db.commit()
        self.db.refresh(execution)

        if use_async:
            redis_ok, _ = check_redis_connection()
            if redis_ok:
                execute_pipeline_task.delay(str(execution.id))
                return PipelineExecutionResponse.model_validate(execution)

        run_pipeline_execution(execution, wf, self.db)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="pipeline_executed",
            description=f"Executed pipeline '{wf.name}' ({execution.status.value})",
            entity_id=str(execution.id),
        )
        return PipelineExecutionResponse.model_validate(execution)

    def list_executions(
        self, *, user: User, workspace_id: uuid.UUID, workflow_id: uuid.UUID
    ) -> list[PipelineExecutionResponse]:
        self._get_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=workflow_id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(PipelineExecution)
            .where(
                PipelineExecution.workspace_id == workspace_id,
                PipelineExecution.workflow_id == workflow_id,
            )
            .order_by(PipelineExecution.created_at.desc())
        )
        items = list(self.db.scalars(stmt).all())
        return [PipelineExecutionResponse.model_validate(e) for e in items]

    def get_execution(
        self, *, user: User, workspace_id: uuid.UUID, execution_id: uuid.UUID
    ) -> PipelineExecutionResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = select(PipelineExecution).where(
            PipelineExecution.workspace_id == workspace_id,
            PipelineExecution.id == execution_id,
        )
        exe = self.db.scalar(stmt)
        if not exe:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pipeline execution not found",
            )
        return PipelineExecutionResponse.model_validate(exe)

    def retry_execution(
        self, *, user: User, workspace_id: uuid.UUID, execution_id: uuid.UUID
    ) -> PipelineExecutionResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.EDITOR,
        )
        stmt = select(PipelineExecution).where(
            PipelineExecution.workspace_id == workspace_id,
            PipelineExecution.id == execution_id,
        )
        prev = self.db.scalar(stmt)
        if not prev:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pipeline execution not found",
            )
        if prev.status != PipelineExecutionStatus.FAILED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only failed executions can be retried",
            )
        return self.execute_workflow(
            user=user,
            workspace_id=workspace_id,
            workflow_id=prev.workflow_id,
        )

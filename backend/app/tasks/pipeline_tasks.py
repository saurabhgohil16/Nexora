from datetime import datetime, timezone
import time
import uuid

from app.analytics.pipeline_engine import execute_pipeline_plan
from app.core.database import SessionLocal
from app.core.logging import logger
from app.models.notification import NotificationCategory
from app.models.pipeline import (
    PipelineExecution,
    PipelineExecutionStatus,
    PipelineWorkflow,
)
from app.services.notification_service import emit_notification
from app.tasks.celery_app import celery_app


def run_pipeline_execution(execution: PipelineExecution, workflow: PipelineWorkflow, db) -> None:
    """Execute a persisted PipelineExecution and update status, logs, and outputs."""
    t0 = time.perf_counter()
    execution.status = PipelineExecutionStatus.RUNNING
    execution.started_at = datetime.now(timezone.utc)
    db.commit()

    result = execute_pipeline_plan(
        db=db,
        workspace_id=execution.workspace_id,
        user_id=execution.triggered_by_id,
        nodes=workflow.nodes,
        edges=workflow.edges,
        execution_plan=execution.execution_plan,
    )

    execution.status = (
        PipelineExecutionStatus.COMPLETED
        if result["status"] == "completed"
        else PipelineExecutionStatus.FAILED
    )
    execution.node_statuses = result["node_statuses"]
    execution.logs = result["logs"]
    execution.output_dataset_ids = result["output_dataset_ids"]
    execution.failed_node_id = result["failed_node_id"]
    execution.error_message = result["error_message"]
    execution.completed_at = datetime.now(timezone.utc)
    execution.duration_ms = int((time.perf_counter() - t0) * 1000)
    db.commit()
    db.refresh(execution)

    is_ok = execution.status == PipelineExecutionStatus.COMPLETED
    emit_notification(
        db,
        user_id=execution.triggered_by_id,
        workspace_id=execution.workspace_id,
        category=(
            NotificationCategory.PIPELINE_COMPLETED
            if is_ok
            else NotificationCategory.PIPELINE_FAILED
        ),
        title=(
            "Pipeline execution completed"
            if is_ok
            else "Pipeline execution failed"
        ),
        message=(
            f"Workflow '{workflow.name}' completed in {execution.duration_ms}ms."
            if is_ok
            else f"Workflow '{workflow.name}' failed: {execution.error_message}"
        ),
        resource_type="pipeline",
        resource_id=str(execution.id),
        dedupe_key=f"pipe_{execution.id}",
    )


@celery_app.task(name="nexora.pipelines.execute")
def execute_pipeline_task(execution_id: str) -> dict[str, str]:
    """Celery background task for executing a visual pipeline."""
    db = SessionLocal()
    try:
        execution = db.get(PipelineExecution, uuid.UUID(execution_id))
        if not execution:
            return {"status": "not_found", "execution_id": execution_id}
        workflow = db.get(PipelineWorkflow, execution.workflow_id)
        if not workflow:
            execution.status = PipelineExecutionStatus.FAILED
            execution.error_message = "Workflow definition not found."
            db.commit()
            return {"status": "failed", "execution_id": execution_id}
        run_pipeline_execution(execution, workflow, db)
        return {"status": execution.status.value, "execution_id": execution_id}
    except Exception as exc:
        logger.exception("Pipeline execution failed id=%s", execution_id)
        return {"status": "failed", "error": str(exc)}
    finally:
        db.close()

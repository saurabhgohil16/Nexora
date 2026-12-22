from pathlib import Path
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analytics.cleaning_engine import (
    CleaningConfigError,
    execute_cleaning_operation,
    preview_cleaning_operation,
    write_dataframe_to_file,
)
from app.analytics.dataset_profiler import _read_dataframe, profile_dataset
from app.models.cleaning import OperationStatus, TransformationOperation
from app.models.dataset import Dataset, DatasetStatus, DatasetVersion
from app.models.notification import NotificationCategory
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.repositories.dataset_repository import DatasetRepository
from app.schemas.cleaning import (
    CleaningOperationRequest,
    CleaningPreviewResponse,
    TransformationOperationResponse,
)
from app.schemas.dataset import DatasetDetailResponse
from app.services.activity_service import record_activity
from app.services.notification_service import emit_notification
from app.services.workspace_service import WorkspaceService
from app.tasks.cleaning_tasks import run_quality_assessment
from app.utils.file_storage import copy_version_file, get_storage_root


class CleaningService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ds_repo = DatasetRepository(db)
        self.ws_service = WorkspaceService(db)

    def _get_ready_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        min_role: WorkspaceRole,
    ) -> Dataset:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        dataset = self.ds_repo.get_in_workspace(workspace_id, dataset_id)
        if not dataset:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset not found",
            )
        if dataset.status != DatasetStatus.READY:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Dataset is not ready (status={dataset.status.value})",
            )
        return dataset

    def preview_operation(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        payload: CleaningOperationRequest,
    ) -> CleaningPreviewResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        try:
            result = preview_cleaning_operation(
                Path(dataset.storage_path),
                dataset.file_format,
                payload.operation_name,
                payload.parameters,
            )
        except CleaningConfigError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc
        return CleaningPreviewResponse(**result)

    def apply_operation(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        payload: CleaningOperationRequest,
    ) -> TransformationOperationResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )

        try:
            df = _read_dataframe(Path(dataset.storage_path), dataset.file_format)
            transformed, affected_cols, affected_rows = execute_cleaning_operation(
                df, payload.operation_name, payload.parameters
            )
        except CleaningConfigError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        # detect_missing is non-mutating inspection; record without bumping version
        if payload.operation_name == "detect_missing":
            op = TransformationOperation(
                workspace_id=workspace_id,
                dataset_id=dataset.id,
                user_id=user.id,
                user_name=user.full_name,
                version_number=dataset.current_version,
                operation_name=payload.operation_name,
                parameters=payload.parameters,
                status=OperationStatus.COMPLETED,
                affected_rows=affected_rows,
                affected_columns=affected_cols,
            )
            self.db.add(op)
            self.db.commit()
            self.db.refresh(op)
            return TransformationOperationResponse.model_validate(op)

        next_version = dataset.current_version + 1
        out_ext = "csv" if dataset.file_format == "csv" else "xlsx"
        target_dir = get_storage_root() / str(workspace_id) / str(dataset.id)
        target_dir.mkdir(parents=True, exist_ok=True)
        target_path = (
            target_dir / f"v{next_version}_{uuid.uuid4().hex[:8]}.{out_ext}"
        ).resolve()

        file_size = write_dataframe_to_file(transformed, target_path, out_ext)
        profile = profile_dataset(target_path, out_ext)

        dataset.storage_path = str(target_path)
        dataset.file_format = out_ext
        dataset.file_size_bytes = file_size
        dataset.row_count = profile["row_count"]
        dataset.column_count = profile["column_count"]
        dataset.schema_json = profile["schema_json"]
        dataset.profiling_summary = profile["profiling_summary"]
        dataset.current_version = next_version

        self.ds_repo.create_version_record(
            dataset_id=dataset.id,
            version_number=next_version,
            created_by_id=user.id,
            note=f"Cleaned via {payload.operation_name}",
            storage_path=str(target_path),
            file_format=out_ext,
            file_size_bytes=file_size,
            row_count=profile["row_count"],
            column_count=profile["column_count"],
        )

        op = TransformationOperation(
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            user_id=user.id,
            user_name=user.full_name,
            version_number=next_version,
            operation_name=payload.operation_name,
            parameters=payload.parameters,
            status=OperationStatus.COMPLETED,
            affected_rows=affected_rows,
            affected_columns=affected_cols,
        )
        self.db.add(op)
        self.db.commit()
        self.db.refresh(op)

        # Reassess quality for the newly generated version
        run_quality_assessment(dataset, self.db)
        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="cleaning_operation",
            description=f"Applied '{payload.operation_name}' to '{dataset.name}' (v{next_version})",
            entity_id=str(dataset.id),
        )
        emit_notification(
            self.db,
            user_id=user.id,
            workspace_id=workspace_id,
            category=NotificationCategory.CLEANING_COMPLETED,
            title="Data cleaning completed",
            message=f"Applied '{payload.operation_name}' on '{dataset.name}' (v{next_version}).",
            resource_type="cleaning",
            resource_id=str(dataset.id),
            dedupe_key=f"clean_{op.id}",
        )

        return TransformationOperationResponse.model_validate(op)

    def list_history(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> list[TransformationOperationResponse]:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        stmt = (
            select(TransformationOperation)
            .where(TransformationOperation.dataset_id == dataset.id)
            .order_by(TransformationOperation.executed_at.desc())
        )
        ops = list(self.db.scalars(stmt).all())
        return [TransformationOperationResponse.model_validate(o) for o in ops]

    def restore_version(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        version_number: int,
    ) -> DatasetDetailResponse:
        dataset = self._get_ready_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        stmt = select(DatasetVersion).where(
            DatasetVersion.dataset_id == dataset.id,
            DatasetVersion.version_number == version_number,
        )
        target_ver = self.db.scalar(stmt)
        if not target_ver or not Path(target_ver.storage_path).exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Version v{version_number} not found",
            )

        next_version = dataset.current_version + 1
        copied_path = copy_version_file(
            source_path=Path(target_ver.storage_path),
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            version=next_version,
            ext=target_ver.file_format,
        )
        profile = profile_dataset(copied_path, target_ver.file_format)

        dataset.storage_path = str(copied_path)
        dataset.file_format = target_ver.file_format
        dataset.file_size_bytes = target_ver.file_size_bytes
        dataset.row_count = profile["row_count"]
        dataset.column_count = profile["column_count"]
        dataset.schema_json = profile["schema_json"]
        dataset.profiling_summary = profile["profiling_summary"]
        dataset.current_version = next_version

        self.ds_repo.create_version_record(
            dataset_id=dataset.id,
            version_number=next_version,
            created_by_id=user.id,
            note=f"Restored from v{version_number}",
            storage_path=str(copied_path),
            file_format=target_ver.file_format,
            file_size_bytes=target_ver.file_size_bytes,
            row_count=profile["row_count"],
            column_count=profile["column_count"],
        )

        op = TransformationOperation(
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            user_id=user.id,
            user_name=user.full_name,
            version_number=next_version,
            operation_name="restore_version",
            parameters={"restored_from_version": version_number},
            status=OperationStatus.RESTORED,
            affected_rows=profile["row_count"],
            affected_columns=[c["name"] for c in profile["schema_json"]],
        )
        self.db.add(op)
        self.db.commit()
        self.db.refresh(dataset)

        run_quality_assessment(dataset, self.db)
        return DatasetDetailResponse.model_validate(dataset)

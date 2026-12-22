import math
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.analytics.dataset_profiler import read_dataset_preview
from app.core.config import settings
from app.core.logging import logger
from app.core.redis import check_redis_connection
from app.models.dataset import Dataset, DatasetStatus
from app.models.notification import NotificationCategory
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.repositories.dataset_repository import DatasetRepository
from app.schemas.dataset import (
    DatasetDetailResponse,
    DatasetListResponse,
    DatasetPreviewResponse,
    DatasetPreviewRow,
    DatasetRenameRequest,
    DatasetResponse,
    DatasetVersionCreateRequest,
    DatasetVersionResponse,
)
from app.services.activity_service import record_activity
from app.services.notification_service import emit_notification
from app.services.workspace_service import WorkspaceService
from app.tasks.dataset_tasks import process_dataset_task, run_dataset_profiling
from app.utils.file_storage import (
    copy_version_file,
    delete_dataset_directory,
    sanitize_filename,
    save_upload_file,
)


class DatasetService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = DatasetRepository(db)
        self.ws_service = WorkspaceService(db)

    def _get_authorized_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        min_role: WorkspaceRole = WorkspaceRole.VIEWER,
    ) -> Dataset:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=min_role,
        )
        dataset = self.repo.get_in_workspace(workspace_id, dataset_id)
        if not dataset:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset not found",
            )
        return dataset

    async def upload_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        file: UploadFile,
        name: str | None = None,
    ) -> DatasetDetailResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.EDITOR,
        )

        dataset_id = uuid.uuid4()
        original_filename = sanitize_filename(file.filename or "dataset.csv")
        dataset_name = (name or Path(original_filename).stem).strip() or "Untitled Dataset"

        storage_path, file_format, file_size = await save_upload_file(
            upload=file,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            version=1,
        )

        dataset = Dataset(
            id=dataset_id,
            workspace_id=workspace_id,
            uploaded_by_id=user.id,
            name=dataset_name[:200],
            original_filename=original_filename[:255],
            storage_path=str(storage_path),
            file_format=file_format,
            file_size_bytes=file_size,
            status=DatasetStatus.PENDING,
            current_version=1,
        )
        self.db.add(dataset)
        self.db.flush()

        self.repo.create_version_record(
            dataset_id=dataset.id,
            version_number=1,
            created_by_id=user.id,
            note="Initial upload",
            storage_path=str(storage_path),
            file_format=file_format,
            file_size_bytes=file_size,
            row_count=None,
            column_count=None,
        )
        self.db.commit()
        self.db.refresh(dataset)

        # Dispatch large files to Celery when Redis broker is available; otherwise profile inline
        should_async = file_size > settings.DATASET_ASYNC_THRESHOLD_BYTES
        if should_async:
            redis_ok, _ = check_redis_connection()
            if redis_ok:
                process_dataset_task.delay(str(dataset.id))
                logger.info("Queued Celery profiling for dataset id=%s", dataset.id)
                return DatasetDetailResponse.model_validate(dataset)

        run_dataset_profiling(dataset, self.db)
        self.db.refresh(dataset)

        if dataset.status == DatasetStatus.FAILED:
            # Clean up invalid malformed dataset so failed uploads return 400
            error_msg = dataset.processing_error or "Invalid dataset file"
            delete_dataset_directory(workspace_id, dataset.id)
            self.db.delete(dataset)
            self.db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error_msg,
            )

        record_activity(
            self.db,
            workspace_id=workspace_id,
            user=user,
            action_type="dataset_upload",
            description=f"Uploaded dataset '{dataset.name}' ({dataset.row_count or 0} rows)",
            entity_id=str(dataset.id),
        )
        emit_notification(
            self.db,
            user_id=user.id,
            workspace_id=workspace_id,
            category=NotificationCategory.DATASET_UPLOADED,
            title="Dataset uploaded",
            message=f"'{dataset.name}' was uploaded successfully ({dataset.row_count or 0} rows).",
            resource_type="dataset",
            resource_id=str(dataset.id),
            dedupe_key=f"ds_upload_{dataset.id}",
        )
        return DatasetDetailResponse.model_validate(dataset)

    def list_datasets(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        search: str | None = None,
        file_format: str | None = None,
        status_filter: DatasetStatus | None = None,
        sort_by: str = "created_at",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 10,
    ) -> DatasetListResponse:
        self.ws_service.require_member(
            workspace_id=workspace_id,
            user_id=user.id,
            min_role=WorkspaceRole.VIEWER,
        )
        items, total = self.repo.list_workspace_datasets(
            workspace_id=workspace_id,
            search=search,
            file_format=file_format,
            status=status_filter,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            page_size=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total else 1
        return DatasetListResponse(
            items=[DatasetResponse.model_validate(d) for d in items],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_detail(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> DatasetDetailResponse:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        return DatasetDetailResponse.model_validate(dataset)

    def get_preview(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        page: int = 1,
        page_size: int = 25,
    ) -> DatasetPreviewResponse:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        if dataset.status != DatasetStatus.READY:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Dataset preview unavailable while status is '{dataset.status.value}'",
            )

        file_path = Path(dataset.storage_path)
        if not file_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset file missing from storage",
            )

        preview = read_dataset_preview(
            file_path,
            dataset.file_format,
            page=page,
            page_size=page_size,
        )
        total_rows = dataset.row_count or 0
        total_pages = max(1, math.ceil(total_rows / page_size)) if total_rows else 1

        return DatasetPreviewResponse(
            dataset_id=dataset.id,
            name=dataset.name,
            columns=preview["columns"],
            schema_json=dataset.schema_json or [],
            rows=[
                DatasetPreviewRow(row_number=r["__row_number"], data=r["data"])
                for r in preview["rows"]
            ],
            total_rows=total_rows,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def rename_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        payload: DatasetRenameRequest,
    ) -> DatasetResponse:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        dataset.name = payload.name.strip()
        self.db.commit()
        self.db.refresh(dataset)
        return DatasetResponse.model_validate(dataset)

    def create_version(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
        payload: DatasetVersionCreateRequest,
    ) -> DatasetVersionResponse:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        next_version = dataset.current_version + 1
        copied_path = copy_version_file(
            source_path=Path(dataset.storage_path),
            workspace_id=workspace_id,
            dataset_id=dataset.id,
            version=next_version,
            ext=dataset.file_format,
        )
        version_record = self.repo.create_version_record(
            dataset_id=dataset.id,
            version_number=next_version,
            created_by_id=user.id,
            note=payload.note.strip() if payload.note else f"Snapshot v{next_version}",
            storage_path=str(copied_path),
            file_format=dataset.file_format,
            file_size_bytes=dataset.file_size_bytes,
            row_count=dataset.row_count,
            column_count=dataset.column_count,
        )
        dataset.current_version = next_version
        dataset.storage_path = str(copied_path)
        self.db.commit()
        self.db.refresh(version_record)
        return DatasetVersionResponse.model_validate(version_record)

    def delete_dataset(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> None:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.EDITOR,
        )
        delete_dataset_directory(workspace_id, dataset.id)
        self.db.delete(dataset)
        self.db.commit()

    def get_download_info(
        self,
        *,
        user: User,
        workspace_id: uuid.UUID,
        dataset_id: uuid.UUID,
    ) -> tuple[Path, str]:
        dataset = self._get_authorized_dataset(
            user=user,
            workspace_id=workspace_id,
            dataset_id=dataset_id,
            min_role=WorkspaceRole.VIEWER,
        )
        # Prefer v1 original file if preserved, otherwise current storage_path
        original_path = Path(dataset.storage_path)
        if dataset.versions:
            v1 = min(dataset.versions, key=lambda v: v.version_number)
            if Path(v1.storage_path).exists():
                original_path = Path(v1.storage_path)
        if not original_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Original dataset file not found",
            )
        return original_path, dataset.original_filename

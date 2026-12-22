import uuid

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.dataset import DatasetStatus
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.dataset import (
    DatasetDetailResponse,
    DatasetListResponse,
    DatasetPreviewResponse,
    DatasetRenameRequest,
    DatasetResponse,
    DatasetVersionCreateRequest,
    DatasetVersionResponse,
)
from app.services.dataset_service import DatasetService

router = APIRouter(
    prefix="/workspaces/{workspace_id}/datasets",
    tags=["Datasets"],
)


@router.post(
    "/upload",
    response_model=DatasetDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and profile a CSV or Excel dataset",
)
async def upload_dataset(
    workspace_id: uuid.UUID,
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetailResponse:
    return await DatasetService(db).upload_dataset(
        user=current_user,
        workspace_id=workspace_id,
        file=file,
        name=name,
    )


@router.get(
    "",
    response_model=DatasetListResponse,
    summary="List datasets in a workspace with search, filter, sort, and pagination",
)
def list_datasets(
    workspace_id: uuid.UUID,
    search: str | None = Query(default=None),
    file_format: str | None = Query(default=None),
    status_filter: DatasetStatus | None = Query(default=None, alias="status"),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetListResponse:
    return DatasetService(db).list_datasets(
        user=current_user,
        workspace_id=workspace_id,
        search=search,
        file_format=file_format,
        status_filter=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{dataset_id}",
    response_model=DatasetDetailResponse,
    summary="Get dataset details, schema, and profiling metadata",
)
def get_dataset_detail(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetailResponse:
    return DatasetService(db).get_detail(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )


@router.get(
    "/{dataset_id}/metadata",
    response_model=DatasetDetailResponse,
    summary="Get dataset metadata and column schema",
)
def get_dataset_metadata(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetailResponse:
    return DatasetService(db).get_detail(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )


@router.get(
    "/{dataset_id}/preview",
    response_model=DatasetPreviewResponse,
    summary="Get paginated spreadsheet preview of dataset rows",
)
def preview_dataset(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetPreviewResponse:
    return DatasetService(db).get_preview(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        page=page,
        page_size=page_size,
    )


@router.patch(
    "/{dataset_id}",
    response_model=DatasetResponse,
    summary="Rename a dataset",
)
def rename_dataset(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    payload: DatasetRenameRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetResponse:
    return DatasetService(db).rename_dataset(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        payload=payload,
    )


@router.post(
    "/{dataset_id}/versions",
    response_model=DatasetVersionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new snapshot version of a dataset",
)
def create_dataset_version(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    payload: DatasetVersionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetVersionResponse:
    return DatasetService(db).create_version(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
        payload=payload,
    )


@router.delete(
    "/{dataset_id}",
    response_model=MessageResponse,
    summary="Delete a dataset and its stored files",
)
def delete_dataset(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    DatasetService(db).delete_dataset(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )
    return MessageResponse(message="Dataset deleted successfully")


@router.get(
    "/{dataset_id}/download",
    summary="Download original uploaded dataset file",
)
def download_dataset(
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    file_path, filename = DatasetService(db).get_download_info(
        user=current_user,
        workspace_id=workspace_id,
        dataset_id=dataset_id,
    )
    return FileResponse(
        path=file_path,
        filename=filename,
        media_type="application/octet-stream",
    )

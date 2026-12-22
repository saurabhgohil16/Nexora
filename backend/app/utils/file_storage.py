from pathlib import Path
import re
import shutil
from typing import Protocol
import uuid

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_EXTENSIONS = {"csv", "xlsx", "xls", "json", "jsonl", "parquet"}


class StorageBackend(Protocol):
    """Abstract storage interface enabling local disk or S3-compatible object storage."""

    def resolve_dataset_dir(
        self, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> Path: ...

    def delete_dataset(
        self, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> None: ...


class LocalStorageBackend:
    """Default local filesystem storage backend."""

    def __init__(self, root_dir: str) -> None:
        self.root = Path(root_dir).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def resolve_dataset_dir(
        self, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> Path:
        target = (self.root / str(workspace_id) / str(dataset_id)).resolve()
        if self.root not in target.parents:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage path.",
            )
        target.mkdir(parents=True, exist_ok=True)
        return target

    def delete_dataset(
        self, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> None:
        target = (self.root / str(workspace_id) / str(dataset_id)).resolve()
        if self.root in target.parents and target.exists() and target.is_dir():
            shutil.rmtree(target, ignore_errors=True)


def get_storage_backend() -> StorageBackend:
    return LocalStorageBackend(settings.DATASET_STORAGE_DIR)


def sanitize_filename(filename: str) -> str:
    name = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("._")
    return cleaned or "dataset"


def extract_extension(filename: str) -> str:
    ext = Path(filename).suffix.lower().lstrip(".")
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file format '.{ext}'. "
                f"Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}."
            ),
        )
    return ext


def validate_file_magic_bytes(file_path: Path, ext: str) -> None:
    """Verify file header bytes match the declared format."""
    with file_path.open("rb") as fh:
        header = fh.read(16)

    if not header:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if ext == "xlsx" and not header.startswith(b"PK"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed XLSX file: invalid archive signature.",
        )

    if ext == "xls" and not header.startswith(b"\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed XLS file: invalid OLE2 signature.",
        )

    if ext == "csv":
        with file_path.open("rb") as fh:
            sample = fh.read(8192)
        if b"\x00" in sample:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid CSV file: binary content detected.",
            )

    if ext in {"json", "jsonl"}:
        stripped = header.lstrip()
        if not (stripped.startswith(b"{") or stripped.startswith(b"[")):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Malformed {ext.upper()} file: expected JSON object or array.",
            )

    if ext == "parquet":
        if not header.startswith(b"PAR1"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed Parquet file: invalid PAR1 magic signature.",
            )


def get_storage_root() -> Path:
    root = Path(settings.DATASET_STORAGE_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


async def save_upload_file(
    *,
    upload: UploadFile,
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    version: int,
) -> tuple[Path, str, int]:
    """Stream an UploadFile to disk while enforcing max file size and magic bytes."""
    original_name = upload.filename or "dataset.csv"
    ext = extract_extension(original_name)
    max_bytes = settings.DATASET_MAX_FILE_SIZE_MB * 1024 * 1024

    target_dir = get_storage_root() / str(workspace_id) / str(dataset_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = (target_dir / f"v{version}_{uuid.uuid4().hex[:8]}.{ext}").resolve()

    total_bytes = 0
    try:
        with target_path.open("wb") as out_file:
            while True:
                chunk = await upload.read(1024 * 1024)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail=f"File exceeds maximum allowed size of {settings.DATASET_MAX_FILE_SIZE_MB} MB.",
                    )
                out_file.write(chunk)

        validate_file_magic_bytes(target_path, ext)
        return target_path, ext, total_bytes
    except Exception:
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise


def copy_version_file(
    *,
    source_path: Path,
    workspace_id: uuid.UUID,
    dataset_id: uuid.UUID,
    version: int,
    ext: str,
) -> Path:
    target_dir = get_storage_root() / str(workspace_id) / str(dataset_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = (target_dir / f"v{version}_{uuid.uuid4().hex[:8]}.{ext}").resolve()
    shutil.copy2(source_path, target_path)
    return target_path


def delete_dataset_directory(workspace_id: uuid.UUID, dataset_id: uuid.UUID) -> None:
    target_dir = (get_storage_root() / str(workspace_id) / str(dataset_id)).resolve()
    if target_dir.exists() and target_dir.is_dir():
        shutil.rmtree(target_dir, ignore_errors=True)

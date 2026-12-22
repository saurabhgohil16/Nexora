"""
S3-compatible object storage adapter for persistent cloud storage
(Cloudflare R2, Backblaze B2, Supabase Storage S3, or AWS S3).

Activated when `STORAGE_BACKEND=s3` and `boto3` is installed.
Local development continues to use the local filesystem (`STORAGE_BACKEND=local`).
"""

from pathlib import Path
from typing import Any

from app.core.config import settings


def is_s3_enabled() -> bool:
    return (
        settings.STORAGE_BACKEND.lower() == "s3"
        and bool(settings.S3_BUCKET_NAME)
        and bool(settings.S3_ACCESS_KEY_ID)
        and bool(settings.S3_SECRET_ACCESS_KEY)
    )


def _get_s3_client() -> Any:
    try:
        import boto3  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "boto3 is required when STORAGE_BACKEND=s3. Install it with `pip install boto3`."
        ) from exc

    return boto3.client(
        "s3",
        endpoint_url=settings.S3_ENDPOINT_URL or None,
        aws_access_key_id=settings.S3_ACCESS_KEY_ID,
        aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
        region_name=settings.S3_REGION or "auto",
    )


def upload_file_to_s3(local_path: Path, object_key: str) -> str:
    client = _get_s3_client()
    client.upload_file(str(local_path), settings.S3_BUCKET_NAME, object_key)
    return object_key


def download_file_from_s3(object_key: str, dest_path: Path) -> Path:
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    client = _get_s3_client()
    client.download_file(settings.S3_BUCKET_NAME, object_key, str(dest_path))
    return dest_path


def delete_object_from_s3(object_key: str) -> None:
    client = _get_s3_client()
    client.delete_object(Bucket=settings.S3_BUCKET_NAME, Key=object_key)


def generate_presigned_download_url(object_key: str, expires_in: int = 300) -> str:
    client = _get_s3_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET_NAME, "Key": object_key},
        ExpiresIn=expires_in,
    )

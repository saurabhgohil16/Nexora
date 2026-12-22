import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.dataset import Dataset, DatasetStatus, DatasetVersion
from app.repositories.base import BaseRepository


class DatasetRepository(BaseRepository[Dataset]):
    def __init__(self, db: Session) -> None:
        super().__init__(Dataset, db)

    def get_in_workspace(
        self, workspace_id: uuid.UUID, dataset_id: uuid.UUID
    ) -> Dataset | None:
        stmt = (
            select(Dataset)
            .options(joinedload(Dataset.versions))
            .where(
                Dataset.workspace_id == workspace_id,
                Dataset.id == dataset_id,
            )
        )
        return self.db.scalar(stmt)

    def list_workspace_datasets(
        self,
        *,
        workspace_id: uuid.UUID,
        search: str | None = None,
        file_format: str | None = None,
        status: DatasetStatus | None = None,
        sort_by: str = "created_at",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 10,
    ) -> tuple[list[Dataset], int]:
        filters = [Dataset.workspace_id == workspace_id]

        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Dataset.name.ilike(pattern),
                    Dataset.original_filename.ilike(pattern),
                )
            )
        if file_format:
            filters.append(Dataset.file_format == file_format.lower())
        if status:
            filters.append(Dataset.status == status)

        count_stmt = select(func.count(Dataset.id)).where(*filters)
        total = int(self.db.scalar(count_stmt) or 0)

        sort_column_map = {
            "name": Dataset.name,
            "file_size_bytes": Dataset.file_size_bytes,
            "row_count": Dataset.row_count,
            "status": Dataset.status,
            "created_at": Dataset.created_at,
        }
        sort_col = sort_column_map.get(sort_by, Dataset.created_at)
        order_expr = sort_col.asc() if sort_dir == "asc" else sort_col.desc()

        stmt = (
            select(Dataset)
            .where(*filters)
            .order_by(order_expr)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(self.db.scalars(stmt).all())
        return items, total

    def create_version_record(
        self,
        *,
        dataset_id: uuid.UUID,
        version_number: int,
        created_by_id: uuid.UUID | None,
        note: str | None,
        storage_path: str,
        file_format: str,
        file_size_bytes: int,
        row_count: int | None,
        column_count: int | None,
    ) -> DatasetVersion:
        version = DatasetVersion(
            dataset_id=dataset_id,
            version_number=version_number,
            created_by_id=created_by_id,
            note=note,
            storage_path=storage_path,
            file_format=file_format,
            file_size_bytes=file_size_bytes,
            row_count=row_count,
            column_count=column_count,
        )
        self.db.add(version)
        self.db.flush()
        return version

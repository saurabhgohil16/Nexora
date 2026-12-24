from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "NEXORA API"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | List[str]) -> List[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    # PostgreSQL
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "nexora"
    POSTGRES_PASSWORD: str = "nexora_dev_password"
    POSTGRES_DB: str = "nexora"
    DATABASE_URL: str | None = None

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.DATABASE_URL:
            url = self.DATABASE_URL.strip()
            if url.startswith("postgres://"):
                return "postgresql+psycopg://" + url[len("postgres://") :]
            if url.startswith("postgresql://"):
                return "postgresql+psycopg://" + url[len("postgresql://") :]
            return url
        return (
            f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    # Redis & Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # Security & JWT
    JWT_SECRET_KEY: str = "change-me-in-production-nexora-super-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 30
    FRONTEND_BASE_URL: str = "http://localhost:5173"

    # Email (Resend HTTPS API for Render Free Tier, or SMTP fallback)
    RESEND_API_KEY: str | None = None
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    EMAIL_FROM: str = "noreply@nexora.local"
    EMAIL_FROM_NAME: str = "NEXORA"

    # Password Reset Rate Limits (per window)
    PASSWORD_RESET_RATE_LIMIT: int = 5
    PASSWORD_RESET_RATE_WINDOW_SEC: int = 900  # 15 min
    PASSWORD_RESET_VERIFY_RATE_LIMIT: int = 20

    # Dataset Storage & Limits
    STORAGE_BACKEND: str = "local"
    S3_ENDPOINT_URL: str | None = None
    S3_BUCKET_NAME: str | None = None
    S3_ACCESS_KEY_ID: str | None = None
    S3_SECRET_ACCESS_KEY: str | None = None
    S3_REGION: str = "auto"
    DATASET_STORAGE_DIR: str = "./storage/datasets"
    AVATAR_STORAGE_DIR: str = "./storage/avatars"
    AVATAR_MAX_SIZE_MB: int = 2
    DATASET_MAX_FILE_SIZE_MB: int = 50
    DATASET_MAX_ROWS: int = 500000
    DATASET_MAX_COLUMNS: int = 200
    DATASET_ASYNC_THRESHOLD_BYTES: int = 2 * 1024 * 1024  # 2 MB

    # ML Training & Artifacts
    ML_MODEL_STORAGE_DIR: str = "./storage/models"
    ML_MAX_TRAINING_ROWS: int = 100000
    ML_MAX_FEATURES: int = 100

    # Predefined Super Admin Bootstrap (set via env/secrets; never hardcoded)
    NEXORA_ADMIN_EMAIL: str | None = None
    NEXORA_ADMIN_INITIAL_PASSWORD: str | None = None
    NEXORA_ADMIN_NAME: str = "NEXORA Super Admin"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

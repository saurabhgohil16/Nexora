from app.tasks.celery_app import celery_app


@celery_app.task(name="nexora.health.ping")
def ping_task() -> dict[str, str]:
    """Lightweight task to verify Celery worker execution."""
    return {"status": "ok", "worker": "nexora-celery"}

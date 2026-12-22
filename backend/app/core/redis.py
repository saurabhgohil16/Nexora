from typing import Tuple

import redis

from app.core.config import settings
from app.core.logging import logger

redis_client = redis.Redis.from_url(
    settings.REDIS_URL,
    decode_responses=True,
    socket_connect_timeout=2,
    socket_timeout=2,
)


def get_redis() -> redis.Redis:
    """Return the shared Redis client."""
    return redis_client


def check_redis_connection() -> Tuple[bool, str]:
    """Verify Redis connectivity with PING."""
    try:
        if redis_client.ping():
            return True, "connected"
        return False, "unexpected ping response"
    except Exception as exc:
        logger.error("Redis health check failed: %s", exc)
        return False, str(exc)

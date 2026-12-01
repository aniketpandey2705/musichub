import time
from collections import deque
from typing import Deque

from cachetools import TTLCache
from fastapi import Depends, Request

from app.api.contract import APIError, ErrorCode
from app.api.deps import get_optional_user
from app.config import settings
from app.models.models import User
from app.redis_client import redis_client


# Bounded in-memory sliding windows so an IP-spoofing flood cannot exhaust RAM
_memory_windows: TTLCache[str, Deque[float]] = TTLCache(maxsize=20_000, ttl=120)


def get_client_ip(request: Request) -> str:
    """
    Resolve the client IP safely.
    Only trust proxy headers (CF-Connecting-IP / X-Forwarded-For) when
    TRUST_PROXY_HEADERS=True (i.e. behind Cloudflare / Nginx / Caddy).
    """
    if settings.TRUST_PROXY_HEADERS:
        cf_ip = request.headers.get("CF-Connecting-IP", "").strip()
        if cf_ip:
            return cf_ip
        forwarded = request.headers.get("X-Forwarded-For", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _client_key(request: Request, user: User | None, scope: str) -> str:
    if user:
        return f"rate:{scope}:user:{user.id}"
    return f"rate:{scope}:ip:{get_client_ip(request)}"


async def check_rate_limit(key: str, limit: int, window_seconds: int) -> bool:
    """Return True if allowed, False if rate limit exceeded."""
    if redis_client:
        try:
            count = await redis_client.incr(key)
            if count == 1:
                await redis_client.expire(key, window_seconds)
            return count <= limit
        except Exception:
            # Fall back to bounded local memory if Redis momentarily fails
            pass

    now = time.monotonic()
    window = _memory_windows.get(key)
    if window is None:
        window = deque()
        _memory_windows[key] = window
    while window and window[0] <= now - window_seconds:
        window.popleft()
    if len(window) >= limit:
        return False
    window.append(now)
    return True


async def enforce_ip_rate_limit(
    request: Request,
    scope: str,
    limit: int,
    window_seconds: int,
) -> None:
    """Fast IP-only rate limit check (runs without auth/DB overhead)."""
    key = f"rate:{scope}:ip:{get_client_ip(request)}"
    if not await check_rate_limit(key, limit, window_seconds):
        raise APIError(ErrorCode.RATE_LIMITED, 429, retryable=True)


async def enforce_rate_limit(
    request: Request,
    user: User | None,
    scope: str,
    limit: int,
    window_seconds: int,
) -> None:
    key = _client_key(request, user, scope)
    if not await check_rate_limit(key, limit, window_seconds):
        raise APIError(ErrorCode.RATE_LIMITED, 429, retryable=True)


def rate_limit(scope: str, limit: int, window_seconds: int):
    async def _dependency(
        request: Request,
        user: User | None = Depends(get_optional_user),
    ) -> None:
        await enforce_rate_limit(request, user, scope, limit, window_seconds)

    return _dependency

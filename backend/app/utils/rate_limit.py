import time
from collections import defaultdict, deque
from typing import Deque

from fastapi import Depends, Request

from app.api.contract import APIError, ErrorCode
from app.api.deps import get_optional_user
from app.models.models import User
from app.redis_client import redis_client


_memory_windows: dict[str, Deque[float]] = defaultdict(deque)


def _client_key(request: Request, user: User | None, scope: str) -> str:
    if user:
        return f"rate:{scope}:user:{user.id}"
    forwarded = request.headers.get("X-Forwarded-For", "")
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
    return f"rate:{scope}:ip:{ip}"


async def enforce_rate_limit(
    request: Request,
    user: User | None,
    scope: str,
    limit: int,
    window_seconds: int,
) -> None:
    key = _client_key(request, user, scope)
    if redis_client:
        count = await redis_client.incr(key)
        if count == 1:
            await redis_client.expire(key, window_seconds)
        if count > limit:
            raise APIError(ErrorCode.RATE_LIMITED, 429, retryable=True)
        return

    now = time.monotonic()
    window = _memory_windows[key]
    while window and window[0] <= now - window_seconds:
        window.popleft()
    if len(window) >= limit:
        raise APIError(ErrorCode.RATE_LIMITED, 429, retryable=True)
    window.append(now)


def rate_limit(scope: str, limit: int, window_seconds: int):
    async def _dependency(
        request: Request,
        user: User | None = Depends(get_optional_user),
    ) -> None:
        await enforce_rate_limit(request, user, scope, limit, window_seconds)

    return _dependency

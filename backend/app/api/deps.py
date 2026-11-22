import asyncio
import uuid
from collections import defaultdict
from cachetools import TTLCache
from fastapi import Depends, HTTPException, Request, status
import jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.models import User
from app.utils.logger import logger


def _extract_token(request: Request) -> str | None:
    """
    Extract a JWT from:
      1. The Authorization: Bearer <token> header   (mobile / API clients)
      2. The session_token httpOnly cookie           (web browser clients)
      3. The ?token=<token> query parameter          (SSE / audio stream clients)
    """
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[len("Bearer "):]
    cookie_token = request.cookies.get("session_token")
    if cookie_token:
        return cookie_token
    query_token = request.query_params.get("token")
    if query_token:
        return query_token
    return None


# Cache validated tokens for 5 minutes to avoid repeated verification
_token_cache = TTLCache(maxsize=1000, ttl=300)
_token_locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)


def _verify_token(token: str) -> uuid.UUID:
    if token in _token_cache:
        return _token_cache[token]

    # Fast-path: local JWT signature verification if SUPABASE_JWT_SECRET is set
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            sub = payload.get("sub")
            if sub:
                user_id = uuid.UUID(sub)
                _token_cache[token] = user_id
                return user_id
        except Exception as jwt_err:
            logger.debug(f"Local Supabase JWT decode failed: {jwt_err}. Falling back to remote Supabase auth check.")

    # Fallback to Supabase API
    try:
        from app.api.auth import get_supabase
        supabase = get_supabase()
        res = supabase.auth.get_user(token)
        if not res or not res.user:
            raise ValueError("Invalid token")
            
        user_id = uuid.UUID(res.user.id)
        _token_cache[token] = user_id
        return user_id
    except Exception as e:
        logger.warning(f"Supabase Token Verification Error: {e}")
        raise ValueError("Invalid token")


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db)
) -> User:
    token = _extract_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated"
        )
        
    lock = _token_locks[token]
    async with lock:
        try:
            user_id = await asyncio.wait_for(
                asyncio.to_thread(_verify_token, token),
                timeout=5.0
            )
        except (ValueError, asyncio.TimeoutError):
            raise HTTPException(status_code=401, detail="Invalid token or authentication timeout")
            
    if token in _token_locks and not lock.locked():
        _token_locks.pop(token, None)
            
    return User(id=user_id)


async def get_optional_user(
    request: Request,
    db: AsyncSession = Depends(get_db)
) -> User | None:
    token = _extract_token(request)
    if not token:
        return None
        
    lock = _token_locks[token]
    async with lock:
        try:
            user_id = await asyncio.wait_for(
                asyncio.to_thread(_verify_token, token),
                timeout=5.0
            )
            if token in _token_locks and not lock.locked():
                _token_locks.pop(token, None)
            return User(id=user_id)
        except (ValueError, asyncio.TimeoutError):
            return None


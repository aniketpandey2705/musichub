from fastapi import Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.models import User
import jwt
import uuid
from app.config import settings


def _extract_token(request: Request) -> str | None:
    """
    Extract a JWT from either:
      1. The Authorization: Bearer <token> header   (mobile / non-cookie clients)
      2. The session_token httpOnly cookie           (web browser clients)
    Priority: Authorization header wins if both are present.
    """
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[len("Bearer "):]
    return request.cookies.get("session_token")


from cachetools import TTLCache

# Cache validated tokens for 5 minutes to avoid network hop on every request
_token_cache = TTLCache(maxsize=1000, ttl=300)

def _verify_token(token: str) -> uuid.UUID:
    from app.api.auth import get_supabase
    
    if token in _token_cache:
        return _token_cache[token]
        
    try:
        supabase = get_supabase()
        res = supabase.auth.get_user(token)
        if not res or not res.user:
            raise ValueError("Invalid token")
            
        user_id = uuid.UUID(res.user.id)
        _token_cache[token] = user_id
        return user_id
    except Exception as e:
        print(f"Supabase Token Verification Error: {e}")
        raise ValueError("Invalid token")

import asyncio
from collections import defaultdict

_token_locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)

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
            
    # Cleanup lock map to prevent memory leaks if many unique tokens
    if token in _token_locks and not lock.locked():
        if len(_token_locks) > 1000:
            _token_locks.clear()
            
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
                if len(_token_locks) > 1000:
                    _token_locks.clear()
                    
            return User(id=user_id)
        except (ValueError, asyncio.TimeoutError):
            return None


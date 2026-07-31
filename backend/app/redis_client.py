import json
from typing import Any, Optional
import redis.asyncio as redis
from app.config import settings

# Global Redis client instance
redis_client: Optional[redis.Redis] = None

async def init_redis():
    global redis_client
    redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
    await redis_client.ping()

async def close_redis():
    global redis_client
    if redis_client:
        await redis_client.aclose()

async def get_cache(key: str) -> Optional[Any]:
    if not redis_client:
        return None
    val = await redis_client.get(key)
    if val:
        return json.loads(val)
    return None

async def set_cache(key: str, value: Any, ttl_seconds: int = 3600):
    if redis_client:
        await redis_client.setex(key, ttl_seconds, json.dumps(value))

async def acquire_semaphore(semaphore_key: str, max_concurrent: int, timeout_seconds: int = 60) -> bool:
    """Simple Redis-based semaphore check using INCR. Returns True if acquired."""
    if not redis_client:
        return True # Fallback if no redis
    
    current = await redis_client.incr(semaphore_key)
    if current == 1:
        # First one to acquire, set expiry to prevent deadlocks
        await redis_client.expire(semaphore_key, timeout_seconds)
    
    if current > max_concurrent:
        await redis_client.decr(semaphore_key)
        return False
    return True

async def release_semaphore(semaphore_key: str):
    if not redis_client:
        return
    await redis_client.decr(semaphore_key)

async def set_circuit_breaker(key: str, active: bool, ttl_seconds: int = 300):
    if redis_client:
        if active:
            await redis_client.setex(key, ttl_seconds, "1")
        else:
            await redis_client.delete(key)

async def is_circuit_breaker_active(key: str) -> bool:
    if not redis_client:
        return False
    val = await redis_client.get(key)
    return val == "1"

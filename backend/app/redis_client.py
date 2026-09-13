import json
from typing import Any, Optional
import time

# Mock redis client that is None to trigger fallbacks in other modules
redis_client = None

_cache = {}
_semaphores = {}
_circuit_breakers = {}

async def init_redis():
    pass

async def close_redis():
    pass

async def get_cache(key: str) -> Optional[Any]:
    if key in _cache:
        val, expiry = _cache[key]
        if expiry and time.time() > expiry:
            del _cache[key]
            return None
        return val
    return None

async def set_cache(key: str, value: Any, ttl_seconds: int = 3600):
    _cache[key] = (value, time.time() + ttl_seconds)

async def delete_cache(key: str):
    _cache.pop(key, None)

async def acquire_semaphore(semaphore_key: str, max_concurrent: int, timeout_seconds: int = 60) -> bool:
    now = time.time()
    if semaphore_key in _semaphores:
        count, expiry = _semaphores[semaphore_key]
        if now > expiry:
            count = 0
    else:
        count = 0
        
    if count >= max_concurrent:
        return False
    
    _semaphores[semaphore_key] = (count + 1, now + timeout_seconds)
    return True

async def release_semaphore(semaphore_key: str):
    if semaphore_key in _semaphores:
        count, expiry = _semaphores[semaphore_key]
        if count > 0:
            _semaphores[semaphore_key] = (count - 1, expiry)

async def set_circuit_breaker(key: str, active: bool, ttl_seconds: int = 300):
    if active:
        _circuit_breakers[key] = time.time() + ttl_seconds
    else:
        _circuit_breakers.pop(key, None)

async def is_circuit_breaker_active(key: str) -> bool:
    if key in _circuit_breakers:
        if time.time() < _circuit_breakers[key]:
            return True
        else:
            del _circuit_breakers[key]
    return False


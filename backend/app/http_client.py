import httpx
from typing import Optional

# Global HTTP client
http_client: Optional[httpx.AsyncClient] = None

def init_http_client():
    global http_client
    # Connection pooling limits for expected concurrency
    limits = httpx.Limits(max_keepalive_connections=50, max_connections=100)
    http_client = httpx.AsyncClient(limits=limits, timeout=10.0, follow_redirects=True)

async def close_http_client():
    global http_client
    if http_client:
        await http_client.aclose()

def get_http_client() -> httpx.AsyncClient:
    global http_client
    if not http_client:
        # Fallback if not initialized
        init_http_client()
    return http_client

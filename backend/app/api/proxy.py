import hashlib
import ipaddress
import os
import socket
import urllib.parse
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from typing import Optional

from app.http_client import get_http_client
from app.utils.logger import logger
from app.utils.rate_limit import rate_limit

router = APIRouter(prefix="/proxy", tags=["proxy"])

# Ensure cache directory exists
CACHE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "cache", "images")
os.makedirs(CACHE_DIR, exist_ok=True)

MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB limit


def _is_safe_image_url(url: str) -> bool:
    """Validate that the target URL is safe against SSRF attacks."""
    try:
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False
        host = parsed.hostname
        if not host:
            return False

        lower_host = host.lower()
        if lower_host in ("localhost", "127.0.0.1", "0.0.0.0", "::1", "metadata.google.internal"):
            return False

        # Disallow loopback / private IP addresses to prevent intranet scanning
        ip_str = socket.gethostbyname(host)
        ip = ipaddress.ip_address(ip_str)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False

        return True
    except Exception:
        return False


@router.get("/image", dependencies=[Depends(rate_limit("proxy_image", limit=120, window_seconds=60))])
async def proxy_image(url: str = Query(..., description="URL of the image to proxy")):
    if not _is_safe_image_url(url):
        raise HTTPException(status_code=400, detail="Invalid or prohibited image URL")

    # Generate a cache key based on the URL
    url_hash = hashlib.md5(url.encode()).hexdigest()
    cache_path = os.path.join(CACHE_DIR, url_hash)

    # If already cached on disk, serve it immediately
    if os.path.exists(cache_path):
        try:
            with open(cache_path, "rb") as f:
                content = f.read()
            return Response(
                content=content,
                media_type="image/jpeg",
                headers={"Cache-Control": "public, max-age=31536000, immutable"},
            )
        except OSError as e:
            logger.warning(f"Error reading image cache file: {e}")

    # Fetch with timeouts and safe headers
    client = get_http_client()
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)",
            "Accept": "image/webp,image/apng,image/*,*/*;q=0.8",
        }
        resp = await client.get(url, headers=headers, follow_redirects=False)
        resp.raise_for_status()

        content_type = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip().lower()
        if not content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Target URL did not return an image")

        content = resp.content
        if len(content) > MAX_IMAGE_SIZE_BYTES:
            raise HTTPException(status_code=400, detail="Image exceeds maximum permitted size")

        # Save to disk cache
        try:
            with open(cache_path, "wb") as f:
                f.write(content)
        except OSError as e:
            logger.warning(f"Failed to cache image to disk: {e}")

        return Response(
            content=content,
            media_type=content_type,
            headers={"Cache-Control": "public, max-age=31536000, immutable"},
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.warning(f"Failed to proxy image '{url}': {e}")
        raise HTTPException(status_code=502, detail="Failed to fetch remote image")

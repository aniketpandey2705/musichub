import httpx
from fastapi import APIRouter, HTTPException, Query, Response
from typing import Optional
from app.http_client import get_http_client
import hashlib
import os

router = APIRouter(prefix="/proxy", tags=["proxy"])

# Ensure cache directory exists
CACHE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "cache", "images")
os.makedirs(CACHE_DIR, exist_ok=True)

@router.get("/image")
async def proxy_image(url: str = Query(..., description="URL of the image to proxy")):
    if not url.startswith("http"):
        raise HTTPException(status_code=400, detail="Invalid URL")

    # Generate a cache key based on the URL
    url_hash = hashlib.md5(url.encode()).hexdigest()
    cache_path = os.path.join(CACHE_DIR, url_hash)

    # If we already have it cached, serve it from disk
    if os.path.exists(cache_path):
        with open(cache_path, "rb") as f:
            content = f.read()
        return Response(content=content, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=31536000"})

    # Otherwise, download it
    client = get_http_client()
    try:
        resp = await client.get(url)
        resp.raise_for_status()
        content = resp.content
        
        # Save to cache
        with open(cache_path, "wb") as f:
            f.write(content)
            
        return Response(content=content, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=31536000"})
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch image: {str(e)}")

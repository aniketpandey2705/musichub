import httpx
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.player import PlayRequest, PlayStatus, HighlightCreate, HighlightResponse
from app.services.player_service import record_play
from app.downloader.ytdlp_client import get_stream_url
from app.api.deps import get_current_user
from app.models.models import User
from app.utils.logger import logger
from app.utils.rate_limit import rate_limit
from app.http_client import get_http_client
import time

router = APIRouter(prefix="/player", tags=["player"])


@router.post("", response_model=PlayStatus)
async def play(
    request: PlayRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PlayStatus:
    """Record a play session for history. Frontend will then directly hit /stream/{video_id}"""
    await record_play(request, db, user.id)
    return PlayStatus(
        id="stream",
        video_id=request.video_id,
        title=request.title,
        channel=request.channel,
        thumbnail_url=request.thumbnail_url,
        duration=request.duration,
        session_date="",
        status="ready",
        progress=100.0,
        error_message=None,
        created_at=datetime.utcnow(),
    )


@router.get("/stream/{video_id}", dependencies=[Depends(rate_limit("player_stream", limit=120, window_seconds=60))])
async def stream_audio(
    video_id: str,
    request: Request,
):
    """Proxy the audio stream from YouTube."""
    stream_url = await get_stream_url(video_id)
    if not stream_url:
        raise HTTPException(status_code=404, detail="Could not resolve audio stream")

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "*/*",
        "Accept-Encoding": "identity",
    }
    range_header = request.headers.get("Range")
    if range_header:
        headers["Range"] = range_header

    client = get_http_client()
    
    start_time = time.perf_counter()
    req = client.build_request("GET", stream_url, headers=headers)
    resp = await client.send(req, stream=True)

    # If stream URL expired or returned 403/404, retry once with a freshly resolved stream URL
    if resp.status_code not in (200, 206):
        await resp.aclose()
        logger.warning(f"Stream proxy returned HTTP {resp.status_code} for {video_id}. Retrying with fresh stream URL...")
        fresh_stream_url = await get_stream_url(video_id, force_refresh=True)
        if fresh_stream_url:
            req = client.build_request("GET", fresh_stream_url, headers=headers)
            resp = await client.send(req, stream=True)

    ttfb = time.perf_counter() - start_time
    logger.info(f"Stream proxy TTFB for {video_id}: {ttfb:.3f}s")

    if resp.status_code not in (200, 206):
        await resp.aclose()
        raise HTTPException(status_code=resp.status_code, detail="Failed to fetch audio stream")

    async def _stream_generator():
        try:
            async for chunk in resp.aiter_bytes(chunk_size=8192):
                yield chunk
        except httpx.RequestError as e:
            logger.debug(f"Stream interrupted for {video_id}: {e}")
        except Exception as e:
            logger.debug(f"Unexpected stream error for {video_id}: {e}")
        finally:
            await resp.aclose()

    response_headers = {}
    for key in ["Content-Type", "Content-Range", "Accept-Ranges"]:
        if key in resp.headers:
            response_headers[key] = resp.headers[key]

    return StreamingResponse(
        _stream_generator(),
        status_code=resp.status_code,
        headers=response_headers,
    )


@router.get("/lyrics/{video_id}")
async def get_lyrics(video_id: str, title: str = "", artist: str = ""):
    """Fetch track lyrics with LRCLIB time-synced support."""
    import asyncio
    from app.services.ytmusic import get_track_lyrics
    return await asyncio.to_thread(get_track_lyrics, video_id, title, artist)

@router.post("/{video_id}/highlights")
async def add_highlight(
    video_id: str,
    highlight: HighlightCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Mark a specific timestamp as liked/highlighted by the user."""
    from app.services.player_service import add_track_highlight
    success = await add_track_highlight(db, user.id, video_id, highlight.timestamp)
    return {"success": success}

@router.get("/{video_id}/highlights", response_model=list[HighlightResponse])
async def get_highlights(
    video_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get aggregated highlights for a track."""
    from app.services.player_service import get_track_highlights
    return await get_track_highlights(db, video_id, user.id)

@router.delete("/{video_id}/highlights/{timestamp}")
async def delete_highlight(
    video_id: str,
    timestamp: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Remove a specific timestamp highlight by the user."""
    from app.services.player_service import remove_track_highlight
    success = await remove_track_highlight(db, user.id, video_id, timestamp)
    return {"success": success}

import asyncio
import json
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.player import PlayRequest, PlayStatus
from app.services.player_service import enqueue_play, get_play_status, get_play_file

router = APIRouter(prefix="/player", tags=["player"])


@router.post("", response_model=PlayStatus)
async def play(
    request: PlayRequest,
    db: AsyncSession = Depends(get_db),
) -> PlayStatus:
    """Enqueue a track for playback. Returns immediately with pending status."""
    play_id = await enqueue_play(request, db)
    status = await get_play_status(play_id, db)
    if not status:
        raise HTTPException(status_code=500, detail="Failed to create play session")
    return status


@router.get("/{play_id}/status", response_model=PlayStatus)
async def play_status(
    play_id: str,
    db: AsyncSession = Depends(get_db),
) -> PlayStatus:
    """Poll download progress for a play session."""
    status = await get_play_status(play_id, db)
    if not status:
        raise HTTPException(status_code=404, detail="Play session not found")
    return status


@router.get("/{play_id}/stream")
async def stream_play_progress(
    play_id: str,
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    """Server-Sent Events stream for real-time playback preparation progress."""

    async def _generator() -> AsyncGenerator[str, None]:
        while True:
            status = await get_play_status(play_id, db)
            if not status:
                yield f"data: {json.dumps({'error': 'not_found'})}\n\n"
                break
            yield f"data: {status.model_dump_json()}\n\n"
            if status.status in ("ready", "error", "cancelled"):
                break
            await asyncio.sleep(0.5)

    return StreamingResponse(
        _generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{play_id}/file")
async def play_file(
    play_id: str,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    """Stream the audio file for a completed play session."""
    file_path = await get_play_file(play_id, db)
    if not file_path:
        raise HTTPException(
            status_code=404,
            detail="Audio file not ready or not found. Check status first.",
        )

    suffix = file_path.suffix.lower()
    media_map = {
        ".mp3": "audio/mpeg",
        ".m4a": "audio/mp4",
        ".webm": "audio/webm",
        ".ogg": "audio/ogg",
        ".opus": "audio/ogg",
        ".aac": "audio/aac",
    }
    media_type = media_map.get(suffix, "audio/webm")

    return FileResponse(
        path=str(file_path),
        filename=file_path.name,
        media_type=media_type,
        headers={"Accept-Ranges": "bytes"},
    )

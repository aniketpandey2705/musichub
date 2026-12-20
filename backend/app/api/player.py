from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.player import PlayRequest, PlayProgressUpdate, PlayStatus, HighlightCreate, HighlightResponse
from app.services.player_service import record_play, update_play_event
from app.api.deps import get_current_user
from app.models.models import User

router = APIRouter(prefix="/player", tags=["player"])


@router.post("", response_model=PlayStatus)
async def play(
    request: PlayRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PlayStatus:
    """Record a play session for history and return its event ID for progress updates."""
    event_id = await record_play(request, db, user.id)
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
        play_event_id=event_id,
        created_at=datetime.utcnow(),
    )


@router.patch("/events/{event_id}")
async def update_play_progress(
    event_id: int,
    payload: PlayProgressUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Update real listening duration, completed, and skipped flags on a PlayEvent."""
    updated = await update_play_event(db, user.id, event_id, payload)
    return {"updated": updated, "event_id": event_id}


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

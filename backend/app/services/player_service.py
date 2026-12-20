from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, func, case
from app.models.models import PlayEvent, TrackHighlight
from app.schemas.player import PlayRequest, PlayProgressUpdate
from app.utils.logger import logger
from app.services.track_service import upsert_track, upsert_user_track_interaction
import datetime

async def record_play(
    request: PlayRequest, db: AsyncSession, user_id: int
) -> int:
    """Record a play session for history and return the created PlayEvent id."""
    
    # 1. Upsert track metadata
    await upsert_track(db, request)
    
    # 2. Record play event with context & client timezone offset
    safe_context = (request.context or "app").strip()[:64] or "app"
    tz_offset = request.tz_offset_min
    if tz_offset is not None and not (-840 <= tz_offset <= 840):
        tz_offset = None

    play_event = PlayEvent(
        user_id=user_id,
        track_id=request.video_id,
        context=safe_context,
        listened_seconds=0,
        completed=False,
        skipped=False,
        tz_offset_min=tz_offset,
    )
    db.add(play_event)
    
    # 3. Upsert user interaction (update last_played_at)
    await upsert_user_track_interaction(
        db=db,
        user_id=user_id,
        track_id=request.video_id,
        last_played_at=datetime.datetime.utcnow()
    )
    
    await db.commit()
    await db.refresh(play_event)
    logger.info(f"Recorded play ({safe_context}): {request.title} [event={play_event.id}] for user {user_id}")
    return play_event.id


async def update_play_event(
    db: AsyncSession, user_id, event_id: int, payload: PlayProgressUpdate
) -> bool:
    """Monotonically update listening seconds, completion, and skip state for a PlayEvent."""
    stmt = select(PlayEvent).where(PlayEvent.id == event_id, PlayEvent.user_id == user_id)
    result = await db.execute(stmt)
    event = result.scalar_one_or_none()
    if not event:
        return False

    clamped_seconds = max(0, min(int(payload.listened_seconds), 60 * 60 * 4))
    if clamped_seconds > (event.listened_seconds or 0):
        event.listened_seconds = clamped_seconds
    if payload.completed:
        event.completed = True
        event.skipped = False
    elif payload.skipped and not event.completed and (event.listened_seconds or 0) < 20:
        event.skipped = True

    await db.commit()
    return True


async def add_track_highlight(db: AsyncSession, user_id, track_id: str, timestamp: int):
    """Add a highlight timestamp for a track."""
    # Optional: check if user already highlighted this exact timestamp to avoid duplicates
    stmt = select(TrackHighlight).where(
        TrackHighlight.user_id == user_id,
        TrackHighlight.track_id == track_id,
        TrackHighlight.timestamp == timestamp
    )
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()
    
    if not existing:
        highlight = TrackHighlight(
            user_id=user_id,
            track_id=track_id,
            timestamp=timestamp
        )
        db.add(highlight)
        await db.commit()
        return True
    return False


async def get_track_highlights(db: AsyncSession, track_id: str, user_id: int = None):
    """Get aggregated highlights for a track and if current user liked them."""
    # We group by timestamp
    # We want count and also a boolean if the current user has liked it
    user_like_expr = func.sum(case((TrackHighlight.user_id == user_id, 1), else_=0)) if user_id else func.sum(0)
    
    stmt = select(
        TrackHighlight.timestamp,
        func.count(TrackHighlight.id).label('count'),
        user_like_expr.label('liked_by_me')
    ).where(
        TrackHighlight.track_id == track_id
    ).group_by(
        TrackHighlight.timestamp
    ).order_by(
        TrackHighlight.timestamp
    )
    
    result = await db.execute(stmt)
    highlights = []
    for row in result.all():
        highlights.append({
            "timestamp": row.timestamp,
            "count": row.count,
            "is_liked_by_me": bool(row.liked_by_me and row.liked_by_me > 0)
        })
    return highlights

async def remove_track_highlight(db: AsyncSession, user_id: int, track_id: str, timestamp: int):
    """Remove a highlight timestamp for a track."""
    stmt = delete(TrackHighlight).where(
        TrackHighlight.user_id == user_id,
        TrackHighlight.track_id == track_id,
        TrackHighlight.timestamp == timestamp
    )
    await db.execute(stmt)
    await db.commit()
    return True

from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import PlayEvent
from app.schemas.player import PlayRequest
from app.utils.logger import logger
from app.services.track_service import upsert_track, upsert_user_track_interaction
import datetime

async def record_play(
    request: PlayRequest, db: AsyncSession, user_id: int
) -> None:
    """Record a play session for history."""
    
    # 1. Upsert track metadata
    await upsert_track(db, request)
    
    # 2. Record play event
    play_event = PlayEvent(
        user_id=user_id,
        track_id=request.video_id,
        context="app"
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
    logger.info(f"Recorded play: {request.title} for user {user_id}")

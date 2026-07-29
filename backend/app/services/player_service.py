from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import PlayHistory
from app.schemas.player import PlayRequest
from app.utils.logger import logger

async def record_play(
    request: PlayRequest, db: AsyncSession, user_id: int
) -> None:
    """Record a play session for history."""
    play_history = PlayHistory(
        user_id=user_id,
        video_id=request.video_id,
        title=request.title,
        channel=request.channel,
        thumbnail_url=request.thumbnail_url,
        duration=request.duration,
    )
    db.add(play_history)
    await db.commit()
    logger.info(f"Recorded play: {request.title} for user {user_id}")

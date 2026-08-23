from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import Track, UserTrackInteraction
from typing import List, Dict, Any
from app.services.track_service import upsert_track, upsert_user_track_interaction

async def get_favorites(db: AsyncSession, user_id: int) -> List[Dict[str, Any]]:
    # Join Track and UserTrackInteraction
    stmt = (
        select(Track, UserTrackInteraction)
        .join(UserTrackInteraction, Track.id == UserTrackInteraction.track_id)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.is_liked == True)
        .order_by(UserTrackInteraction.updated_at.desc())
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "id": inter.track_id, # for backwards compat
            "video_id": track.id,
            "title": track.title,
            "channel": track.channel,
            "thumbnail_url": track.thumbnail_url,
            "duration": track.duration,
            "created_at": inter.created_at # The time it was added is approx updated_at or created_at
        }
        for track, inter in rows
    ]

async def add_favorite(db: AsyncSession, user_id: int, req: Any) -> Dict[str, Any]:
    # Upsert track metadata first
    await upsert_track(db, req)
    
    # Upsert interaction
    await upsert_user_track_interaction(
        db=db,
        user_id=user_id,
        track_id=req.video_id,
        is_liked=True
    )
    
    await db.commit()
    return {"status": "ok", "video_id": req.video_id}

async def remove_favorite(db: AsyncSession, user_id: int, video_id: str) -> bool:
    await upsert_user_track_interaction(
        db=db,
        user_id=user_id,
        track_id=video_id,
        is_liked=False
    )
    await db.commit()
    # Assume it always succeeds since it's an upsert
    return True

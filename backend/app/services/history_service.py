from sqlalchemy import delete, desc, select, update, func
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Any, Dict, List

from app.models.models import SearchHistory, PlayEvent, Track, UserTrackInteraction


async def get_download_history(
    db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0
) -> List[Dict[str, Any]]:
    # In the new schema, downloaded tracks are just tracks with is_downloaded=True
    stmt = (
        select(Track, UserTrackInteraction)
        .join(UserTrackInteraction, Track.id == UserTrackInteraction.track_id)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.is_downloaded == True)
        .order_by(desc(UserTrackInteraction.updated_at))
        .limit(limit)
        .offset(offset)
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "id": track.id,
            "video_id": track.id,
            "title": track.title,
            "channel": track.channel,
            "thumbnail_url": track.thumbnail_url,
            "duration": track.duration,
            "format": "mp3",
            "status": "done",
            "progress": 1.0,
            "created_at": inter.created_at,
            "completed_at": inter.updated_at
        }
        for track, inter in rows
    ]


async def clear_download_history(db: AsyncSession, user_id: int) -> int:
    stmt = (
        update(UserTrackInteraction)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.is_downloaded == True)
        .values(is_downloaded=False)
    )
    res = await db.execute(stmt)
    await db.commit()
    return res.rowcount


async def get_search_history(
    db: AsyncSession, user_id: int, limit: int = 10
) -> list[str]:
    result = await db.execute(
        select(SearchHistory.query)
        .where(SearchHistory.user_id == user_id)
        .order_by(desc(SearchHistory.created_at))
        .limit(limit * 5)
    )
    queries = result.scalars().all()

    seen: set[str] = set()
    unique: list[str] = []
    for q in queries:
        if q not in seen:
            seen.add(q)
            unique.append(q)
            if len(unique) >= limit:
                break
    return unique


async def clear_search_history(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(delete(SearchHistory).where(SearchHistory.user_id == user_id))
    await db.commit()
    return result.rowcount

async def get_play_history(
    db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0
):
    stmt = (
        select(UserTrackInteraction, Track)
        .join(Track, UserTrackInteraction.track_id == Track.id)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.last_played_at.isnot(None))
        .order_by(desc(UserTrackInteraction.last_played_at))
        .limit(limit)
        .offset(offset)
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "id": track.id,
            "video_id": track.id,
            "title": track.title,
            "channel": track.channel,
            "thumbnail_url": track.thumbnail_url,
            "duration": track.duration,
            "played_at": inter.last_played_at,
            "context": "app"
        }
        for inter, track in rows
    ]

async def get_top_listening(
    db: AsyncSession, user_id: int, limit: int = 20
):
    stmt = (
        select(Track, func.count(PlayEvent.id).label('play_count'))
        .join(PlayEvent, Track.id == PlayEvent.track_id)
        .where(PlayEvent.user_id == user_id)
        .group_by(Track.id)
        .order_by(desc('play_count'))
        .limit(limit)
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "video_id": track.id,
            "title": track.title,
            "channel": track.channel,
            "thumbnail_url": track.thumbnail_url,
            "duration": track.duration,
            "play_count": play_count
        }
        for track, play_count in rows
    ]

async def get_top_artists(
    db: AsyncSession, user_id: int, limit: int = 10
):
    """Get the top artists based on play count."""
    stmt = (
        select(
            Track.channel, 
            func.count(PlayEvent.id).label('play_count'),
            # Get the thumbnail of the most played track by this artist as the artist image
            func.max(Track.thumbnail_url).label('thumbnail_url')
        )
        .join(PlayEvent, Track.id == PlayEvent.track_id)
        .where(PlayEvent.user_id == user_id)
        .group_by(Track.channel)
        .order_by(desc('play_count'))
        .limit(limit)
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "artist": channel,
            "play_count": play_count,
            "thumbnail_url": thumbnail_url
        }
        for channel, play_count, thumbnail_url in rows
    ]

async def clear_play_history(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(delete(PlayEvent).where(PlayEvent.user_id == user_id))
    await db.execute(
        update(UserTrackInteraction)
        .where(UserTrackInteraction.user_id == user_id)
        .values(last_played_at=None)
    )
    await db.commit()
    return result.rowcount

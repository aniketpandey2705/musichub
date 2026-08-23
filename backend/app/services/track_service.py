from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert
from app.models.models import Track, UserTrackInteraction
from typing import Any

async def upsert_track(db: AsyncSession, track_data: Any) -> None:
    """Upserts a track into the tracks table, preserving existing non-empty metadata if new fields are partial."""
    
    if isinstance(track_data, dict):
        video_id = track_data.get("video_id") or track_data.get("id")
        title = track_data.get("title", "")
        channel = track_data.get("channel") or track_data.get("artist_name", "")
        thumbnail_url = track_data.get("thumbnail_url", "")
        duration = track_data.get("duration", 0)
        album_name = track_data.get("album_name")
    else:
        video_id = getattr(track_data, "video_id", None) or getattr(track_data, "id", None)
        title = getattr(track_data, "title", "")
        channel = getattr(track_data, "channel", "") or getattr(track_data, "artist_name", "")
        thumbnail_url = getattr(track_data, "thumbnail_url", "")
        duration = getattr(track_data, "duration", 0)
        album_name = getattr(track_data, "album_name", None)

    if not video_id:
        return

    values = {
        "id": video_id,
        "title": title,
        "channel": channel,
        "thumbnail_url": thumbnail_url,
        "duration": duration,
        "album_name": album_name,
    }

    stmt = insert(Track).values(**values)
    
    # On conflict, update metadata only when the new incoming data is actually present and non-empty
    stmt = stmt.on_conflict_do_update(
        index_elements=['id'],
        set_=dict(
            title=func.coalesce(func.nullif(stmt.excluded.title, ''), Track.title),
            channel=func.coalesce(func.nullif(stmt.excluded.channel, ''), Track.channel),
            thumbnail_url=func.coalesce(func.nullif(stmt.excluded.thumbnail_url, ''), Track.thumbnail_url),
            duration=func.coalesce(func.nullif(stmt.excluded.duration, 0), Track.duration),
            album_name=func.coalesce(func.nullif(stmt.excluded.album_name, ''), Track.album_name),
        )
    )
    
    await db.execute(stmt)


async def upsert_user_track_interaction(
    db: AsyncSession, 
    user_id: int, 
    track_id: str, 
    is_liked: bool | None = None,
    is_downloaded: bool | None = None,
    last_played_at: Any | None = None
) -> None:
    """Upserts user interaction state for a track."""
    
    values = {
        "user_id": user_id,
        "track_id": track_id
    }
    set_values = {}
    
    if is_liked is not None:
        values["is_liked"] = is_liked
        set_values["is_liked"] = is_liked
    if is_downloaded is not None:
        values["is_downloaded"] = is_downloaded
        set_values["is_downloaded"] = is_downloaded
    if last_played_at is not None:
        values["last_played_at"] = last_played_at
        set_values["last_played_at"] = last_played_at
        
    if not set_values:
        return # Nothing to update
        
    stmt = insert(UserTrackInteraction).values(**values)
    stmt = stmt.on_conflict_do_update(
        index_elements=['user_id', 'track_id'],
        set_=set_values
    )
    
    await db.execute(stmt)

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, desc
from app.models.models import Playlist, PlaylistSong
from typing import List, Dict, Any

async def create_playlist(db: AsyncSession, user_id: int, title: str) -> Dict[str, Any]:
    pl = Playlist(id=str(uuid.uuid4()), user_id=user_id, title=title)
    db.add(pl)
    await db.commit()
    return {"id": pl.id, "title": pl.title, "songs": []}

async def get_playlists(db: AsyncSession, user_id: int) -> List[Dict[str, Any]]:
    result = await db.execute(
        select(Playlist).where(Playlist.user_id == user_id).order_by(desc(Playlist.created_at))
    )
    playlists = result.scalars().all()
    
    # A bit inefficient to N+1 here, but this is lightweight
    out = []
    for pl in playlists:
        songs_result = await db.execute(
            select(PlaylistSong).where(PlaylistSong.playlist_id == pl.id).order_by(PlaylistSong.sort_order)
        )
        songs = songs_result.scalars().all()
        out.append({
            "id": pl.id,
            "title": pl.title,
            "songs": [
                {
                    "id": s.id,
                    "video_id": s.video_id,
                    "title": s.title,
                    "channel": s.channel,
                    "thumbnail_url": s.thumbnail_url,
                    "duration": s.duration
                }
                for s in songs
            ]
        })
    return out

async def get_playlist(db: AsyncSession, user_id: int, playlist_id: str) -> Dict[str, Any]:
    pl = (await db.execute(select(Playlist).where(Playlist.id == playlist_id, Playlist.user_id == user_id))).scalar_one_or_none()
    if not pl:
        return None
    songs = (await db.execute(select(PlaylistSong).where(PlaylistSong.playlist_id == playlist_id).order_by(PlaylistSong.sort_order))).scalars().all()
    return {
        "id": pl.id,
        "title": pl.title,
        "songs": [
            {
                "id": s.id,
                "video_id": s.video_id,
                "title": s.title,
                "channel": s.channel,
                "thumbnail_url": s.thumbnail_url,
                "duration": s.duration
            }
            for s in songs
        ]
    }

async def update_playlist(db: AsyncSession, user_id: int, playlist_id: str, title: str) -> Dict[str, Any]:
    pl = (await db.execute(select(Playlist).where(Playlist.id == playlist_id, Playlist.user_id == user_id))).scalar_one_or_none()
    if not pl:
        return None
    pl.title = title
    await db.commit()
    return await get_playlist(db, user_id, playlist_id)

async def delete_playlist(db: AsyncSession, user_id: int, playlist_id: str) -> bool:
    pl = (await db.execute(select(Playlist).where(Playlist.id == playlist_id, Playlist.user_id == user_id))).scalar_one_or_none()
    if not pl:
        return False
    await db.execute(delete(PlaylistSong).where(PlaylistSong.playlist_id == playlist_id))
    await db.execute(delete(Playlist).where(Playlist.id == playlist_id))
    await db.commit()
    return True

async def add_song(db: AsyncSession, playlist_id: str, req: Any) -> Dict[str, Any]:
    songs = (await db.execute(select(PlaylistSong).where(PlaylistSong.playlist_id == playlist_id))).scalars().all()
    max_order = max([s.sort_order for s in songs] + [-1])
    
    # Check if already exists to prevent exact dupes in simple flows, though users might want dupes.
    # We will allow dupes since PlaylistSong has its own UUID.
    
    ps = PlaylistSong(
        id=str(uuid.uuid4()),
        playlist_id=playlist_id,
        video_id=req.video_id,
        title=req.title,
        channel=req.channel,
        thumbnail_url=req.thumbnail_url,
        duration=req.duration,
        sort_order=max_order + 1
    )
    db.add(ps)
    await db.commit()
    return {
        "id": ps.id,
        "video_id": ps.video_id,
        "title": ps.title,
        "channel": ps.channel,
        "thumbnail_url": ps.thumbnail_url,
        "duration": ps.duration
    }

async def remove_song(db: AsyncSession, playlist_id: str, song_id: str):
    await db.execute(delete(PlaylistSong).where(PlaylistSong.id == song_id, PlaylistSong.playlist_id == playlist_id))
    await db.commit()

async def reorder_songs(db: AsyncSession, playlist_id: str, song_ids: List[str]):
    songs = (await db.execute(select(PlaylistSong).where(PlaylistSong.playlist_id == playlist_id))).scalars().all()
    song_map = {s.id: s for s in songs}
    for i, sid in enumerate(song_ids):
        if sid in song_map:
            song_map[sid].sort_order = i
    await db.commit()

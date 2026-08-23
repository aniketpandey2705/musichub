import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, desc
from app.models.models import Playlist, PlaylistTrack, Track
from typing import List, Dict, Any
from app.services.track_service import upsert_track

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
    
    out = []
    for pl in playlists:
        songs_result = await db.execute(
            select(PlaylistTrack, Track)
            .join(Track, PlaylistTrack.track_id == Track.id)
            .where(PlaylistTrack.playlist_id == pl.id)
            .order_by(PlaylistTrack.sort_order)
        )
        songs = songs_result.all()
        out.append({
            "id": pl.id,
            "title": pl.title,
            "songs": [
                {
                    "id": pt.id,
                    "video_id": track.id,
                    "title": track.title,
                    "channel": track.channel,
                    "thumbnail_url": track.thumbnail_url,
                    "duration": track.duration
                }
                for pt, track in songs
            ]
        })
    return out

async def get_playlist(db: AsyncSession, user_id: int, playlist_id: str) -> Dict[str, Any]:
    pl = (await db.execute(select(Playlist).where(Playlist.id == playlist_id, Playlist.user_id == user_id))).scalar_one_or_none()
    if not pl:
        return None
    songs_result = await db.execute(
        select(PlaylistTrack, Track)
        .join(Track, PlaylistTrack.track_id == Track.id)
        .where(PlaylistTrack.playlist_id == playlist_id)
        .order_by(PlaylistTrack.sort_order)
    )
    songs = songs_result.all()
    return {
        "id": pl.id,
        "title": pl.title,
        "songs": [
            {
                "id": pt.id,
                "video_id": track.id,
                "title": track.title,
                "channel": track.channel,
                "thumbnail_url": track.thumbnail_url,
                "duration": track.duration
            }
            for pt, track in songs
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
    await db.execute(delete(Playlist).where(Playlist.id == playlist_id))
    await db.commit()
    return True

async def add_song(db: AsyncSession, playlist_id: str, req: Any) -> Dict[str, Any]:
    await upsert_track(db, req)
    
    songs = (await db.execute(select(PlaylistTrack).where(PlaylistTrack.playlist_id == playlist_id))).scalars().all()
    max_order = max([s.sort_order for s in songs] + [-1])
    
    pt = PlaylistTrack(
        id=str(uuid.uuid4()),
        playlist_id=playlist_id,
        track_id=req.video_id,
        sort_order=max_order + 1
    )
    db.add(pt)
    await db.commit()
    return {
        "id": pt.id,
        "video_id": req.video_id,
        "title": req.title,
        "channel": req.channel,
        "thumbnail_url": req.thumbnail_url,
        "duration": req.duration
    }

async def remove_song(db: AsyncSession, playlist_id: str, song_id: str):
    await db.execute(delete(PlaylistTrack).where(PlaylistTrack.id == song_id, PlaylistTrack.playlist_id == playlist_id))
    await db.commit()

async def reorder_songs(db: AsyncSession, playlist_id: str, song_ids: List[str]):
    songs = (await db.execute(select(PlaylistTrack).where(PlaylistTrack.playlist_id == playlist_id))).scalars().all()
    song_map = {s.id: s for s in songs}
    for i, sid in enumerate(song_ids):
        if sid in song_map:
            song_map[sid].sort_order = i
    await db.commit()

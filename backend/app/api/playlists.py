from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Dict, Any

from app.database import get_db
from app.api.deps import get_current_user
from app.models.models import User
from app.services.playlist_service import (
    create_playlist, get_playlists, get_playlist, delete_playlist, update_playlist,
    add_song, remove_song, reorder_songs
)
from pydantic import BaseModel

router = APIRouter(prefix="/playlists", tags=["playlists"])


class PlaylistCreate(BaseModel):
    title: str

class SongAdd(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int

class ReorderRequest(BaseModel):
    song_ids: List[str]  # Ordered list of PlaylistSong.id

@router.post("", response_model=Dict[str, Any])
async def create(
    req: PlaylistCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await create_playlist(db, user.id, req.title)

@router.get("", response_model=List[Dict[str, Any]])
async def list_all(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await get_playlists(db, user.id)

@router.get("/{playlist_id}", response_model=Dict[str, Any])
async def get_single(
    playlist_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    pl = await get_playlist(db, user.id, playlist_id)
    if not pl:
        raise HTTPException(404, "Playlist not found")
    return pl

@router.put("/{playlist_id}", response_model=Dict[str, Any])
async def update(
    playlist_id: str,
    req: PlaylistCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    pl = await update_playlist(db, user.id, playlist_id, req.title)
    if not pl:
        raise HTTPException(404, "Playlist not found")
    return pl

@router.delete("/{playlist_id}")
async def delete(
    playlist_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    success = await delete_playlist(db, user.id, playlist_id)
    if not success:
        raise HTTPException(404, "Playlist not found")
    return {"status": "ok"}

@router.post("/{playlist_id}/songs")
async def add_playlist_song(
    playlist_id: str,
    req: SongAdd,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    pl = await get_playlist(db, user.id, playlist_id)
    if not pl:
        raise HTTPException(404, "Playlist not found")
    return await add_song(db, playlist_id, req)

@router.delete("/{playlist_id}/songs/{song_id}")
async def remove_playlist_song(
    playlist_id: str,
    song_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    pl = await get_playlist(db, user.id, playlist_id)
    if not pl:
        raise HTTPException(404, "Playlist not found")
    await remove_song(db, playlist_id, song_id)
    return {"status": "ok"}

@router.put("/{playlist_id}/songs/reorder")
async def reorder_playlist_songs(
    playlist_id: str,
    req: ReorderRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    pl = await get_playlist(db, user.id, playlist_id)
    if not pl:
        raise HTTPException(404, "Playlist not found")
    await reorder_songs(db, playlist_id, req.song_ids)
    return {"status": "ok"}

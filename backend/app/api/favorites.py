from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Dict, Any

from app.database import get_db
from app.api.deps import get_current_user
from app.models.models import User
from app.services.favorite_service import get_favorites, add_favorite, remove_favorite
from pydantic import BaseModel

router = APIRouter(prefix="/favorites", tags=["favorites"])

class FavoriteAdd(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int

@router.get("", response_model=List[Dict[str, Any]])
async def list_favorites(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await get_favorites(db, user.id)

@router.post("")
async def create_favorite(
    req: FavoriteAdd,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await add_favorite(db, user.id, req)

@router.delete("/{video_id}")
async def delete_favorite(
    video_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    success = await remove_favorite(db, user.id, video_id)
    if not success:
        raise HTTPException(404, "Favorite not found")
    return {"status": "ok"}

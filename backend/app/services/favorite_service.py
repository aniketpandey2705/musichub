from sqlalchemy import select, delete, desc
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import Favorite
from typing import List, Dict, Any

async def get_favorites(db: AsyncSession, user_id: int) -> List[Dict[str, Any]]:
    result = await db.execute(
        select(Favorite)
        .where(Favorite.user_id == user_id)
        .order_by(desc(Favorite.created_at))
    )
    favs = result.scalars().all()
    return [
        {
            "id": f.id,
            "video_id": f.video_id,
            "title": f.title,
            "channel": f.channel,
            "thumbnail_url": f.thumbnail_url,
            "duration": f.duration,
            "created_at": f.created_at
        }
        for f in favs
    ]

async def add_favorite(db: AsyncSession, user_id: int, req: Any) -> Dict[str, Any]:
    # Check if already exists
    existing = await db.execute(
        select(Favorite).where(Favorite.user_id == user_id, Favorite.video_id == req.video_id)
    )
    if existing.scalar_one_or_none():
        return {"status": "already_exists"}

    fav = Favorite(
        user_id=user_id,
        video_id=req.video_id,
        title=req.title,
        channel=req.channel,
        thumbnail_url=req.thumbnail_url,
        duration=req.duration
    )
    db.add(fav)
    await db.commit()
    return {"status": "ok", "video_id": fav.video_id}

async def remove_favorite(db: AsyncSession, user_id: int, video_id: str) -> bool:
    res = await db.execute(
        delete(Favorite).where(Favorite.user_id == user_id, Favorite.video_id == video_id)
    )
    await db.commit()
    return res.rowcount > 0

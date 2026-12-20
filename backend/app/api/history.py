from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.download import DownloadHistoryItem
from app.services.history_service import (
    clear_download_history,
    clear_search_history,
    get_download_history,
    get_search_history,
    get_play_history,
    clear_play_history
)
from app.api.deps import get_current_user
from app.models.models import User
from app.schemas.download import DownloadRequest
from app.services.track_service import upsert_track, upsert_user_track_interaction

router = APIRouter(prefix="/history", tags=["history"])

@router.post("/downloads")
async def sync_download_history(
    request: DownloadRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await upsert_track(db, request)
    await upsert_user_track_interaction(db, user.id, request.video_id, is_downloaded=True)
    await db.commit()
    return {"status": "synced"}


@router.get("/downloads", response_model=list[DownloadHistoryItem])
async def downloads_history(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[DownloadHistoryItem]:
    return await get_download_history(db, user.id, limit=limit, offset=offset)


@router.delete("/downloads")
async def clear_downloads(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    count = await clear_download_history(db, user.id)
    return {"cleared": count}


@router.get("/searches", response_model=list[str])
async def searches_history(
    limit: int = Query(10, ge=1, le=20),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[str]:
    return await get_search_history(db, user.id, limit=limit)


@router.delete("/searches")
async def clear_searches(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    count = await clear_search_history(db, user.id)
    return {"cleared": count}

@router.get("/plays")
async def plays_history(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_play_history(db, user.id, limit=limit, offset=offset)

@router.get("/top")
async def top_listening(
    limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from app.services.history_service import get_top_listening
    return await get_top_listening(db, user.id, limit=limit)

@router.get("/top-artists")
async def top_artists(
    limit: int = Query(10, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from app.services.history_service import get_top_artists
    return await get_top_artists(db, user.id, limit=limit)


@router.get("/wrapped")
async def wrapped_stats(
    period: str = Query("month", pattern="^(month|year|all)$"),
    value: str | None = Query(None, description="YYYY-MM for month, YYYY for year"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate monthly recap, yearly Wrapped, or all-time listening stats including TrackHighlight moments."""
    from app.services.wrapped_service import get_wrapped_stats
    return await get_wrapped_stats(db, user.id, period=period, value=value)

@router.get("/artist-thumbnail/{artist_name}")
async def get_artist_thumbnail_endpoint(
    artist_name: str
):
    from app.services.ytmusic import get_artist_thumbnail
    import asyncio
    
    # Run the synchronous YTMusic call in a threadpool
    loop = asyncio.get_running_loop()
    thumbnail_url = await loop.run_in_executor(None, get_artist_thumbnail, artist_name)
    
    if thumbnail_url:
        return {"url": thumbnail_url}
    return {"url": None}

@router.delete("/plays")
async def clear_plays(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    count = await clear_play_history(db, user.id)
    return {"cleared": count}

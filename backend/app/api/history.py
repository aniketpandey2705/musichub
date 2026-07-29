from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.download import DownloadHistoryItem
from app.services.history_service import (
    clear_download_history,
    clear_search_history,
    get_download_history,
    get_search_history,
)

router = APIRouter(prefix="/history", tags=["history"])


@router.get("/downloads", response_model=list[DownloadHistoryItem])
async def downloads_history(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[DownloadHistoryItem]:
    return await get_download_history(db, limit=limit, offset=offset)


@router.delete("/downloads")
async def clear_downloads(
    db: AsyncSession = Depends(get_db),
) -> dict:
    count = await clear_download_history(db)
    return {"cleared": count}


@router.get("/searches", response_model=list[str])
async def searches_history(
    limit: int = Query(10, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
) -> list[str]:
    return await get_search_history(db, limit=limit)


@router.delete("/searches")
async def clear_searches(
    db: AsyncSession = Depends(get_db),
) -> dict:
    count = await clear_search_history(db)
    return {"cleared": count}

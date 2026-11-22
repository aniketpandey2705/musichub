from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.search import SearchResponse
from app.services.search_service import search
from app.api.deps import get_optional_user
from app.models.models import User
from app.utils.rate_limit import rate_limit

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse, dependencies=[Depends(rate_limit("search", limit=60, window_seconds=60))])
async def search_youtube(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=50),
    duration: str | None = Query(None, pattern="^(short|medium|long)$"),
    upload_date: str | None = Query(None, pattern="^(hour|today|week|month|year)$"),
    sort: str = Query("relevance", pattern="^(relevance|views|date)$"),
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
) -> SearchResponse:
    return await search(
        query=q,
        limit=limit,
        db=db,
        user_id=user.id if user else None,
        duration_filter=duration,
        upload_date_filter=upload_date,
    )


from app.services.ytmusic import search_ytmusic_songs

@router.get("/featured-mix")
async def get_featured_mix():
    """Fetch curated recommended playlist tracks for the Featured Mix home section."""
    try:
        results = search_ytmusic_songs("Global Top Charts Hits Mix 2026", limit=15)
        return {
            "title": "Weekly Featured Mix",
            "subtitle": "Curated top charts & trending discoveries",
            "tracks": results,
        }
    except Exception:
        return {
            "title": "Weekly Featured Mix",
            "subtitle": "Curated top charts & trending discoveries",
            "tracks": [],
        }


from app.services.ytmusic import recommend_ytmusic_songs

@router.get("/recommend")
async def get_recommendations(video_id: str = Query(..., min_length=1), limit: int = Query(20, ge=1, le=50)):
    """Fetch recommendations (similar songs) using YTMusic's radio feature."""
    try:
        results = recommend_ytmusic_songs(video_id, limit=limit)
        return {"tracks": results}
    except Exception as e:
        return {"tracks": []}


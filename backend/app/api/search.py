from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.search import SearchResponse
from app.services.search_service import search
from app.api.deps import get_optional_user
from app.models.models import User

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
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
        sort=sort,
    )

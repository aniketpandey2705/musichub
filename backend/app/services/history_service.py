from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import Download, SearchHistory, PlayHistory
from app.schemas.download import DownloadHistoryItem


async def get_download_history(
    db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0
) -> list[DownloadHistoryItem]:
    result = await db.execute(
        select(Download)
        .where(
            Download.status.in_(["done", "error", "cancelled"]),
            Download.user_id == user_id,
        )
        .order_by(desc(Download.created_at))
        .limit(limit)
        .offset(offset)
    )
    return [
        DownloadHistoryItem.model_validate(d) for d in result.scalars().all()
    ]


async def clear_download_history(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(
        delete(Download).where(
            Download.status.in_(["done", "error", "cancelled"]),
            Download.user_id == user_id,
        )
    )
    await db.commit()
    return result.rowcount


async def get_search_history(
    db: AsyncSession, user_id: int, limit: int = 10
) -> list[str]:
    result = await db.execute(
        select(SearchHistory.query)
        .where(SearchHistory.user_id == user_id)
        .order_by(desc(SearchHistory.created_at))
        .limit(limit * 5)
    )
    queries = result.scalars().all()

    seen: set[str] = set()
    unique: list[str] = []
    for q in queries:
        if q not in seen:
            seen.add(q)
            unique.append(q)
            if len(unique) >= limit:
                break
    return unique


async def clear_search_history(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(delete(SearchHistory).where(SearchHistory.user_id == user_id))
    await db.commit()
    return result.rowcount

async def get_play_history(
    db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0
):
    result = await db.execute(
        select(PlayHistory)
        .where(PlayHistory.user_id == user_id)
        .order_by(desc(PlayHistory.played_at))
        .limit(limit)
        .offset(offset)
    )
    return result.scalars().all()

async def clear_play_history(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(delete(PlayHistory).where(PlayHistory.user_id == user_id))
    await db.commit()
    return result.rowcount

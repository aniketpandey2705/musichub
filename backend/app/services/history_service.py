from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import Download, SearchHistory
from app.schemas.download import DownloadHistoryItem


async def get_download_history(
    db: AsyncSession, limit: int = 50, offset: int = 0
) -> list[DownloadHistoryItem]:
    result = await db.execute(
        select(Download)
        .where(Download.status.in_(["done", "error", "cancelled"]))
        .order_by(desc(Download.created_at))
        .limit(limit)
        .offset(offset)
    )
    return [
        DownloadHistoryItem.model_validate(d) for d in result.scalars().all()
    ]


async def clear_download_history(db: AsyncSession) -> int:
    result = await db.execute(
        delete(Download).where(
            Download.status.in_(["done", "error", "cancelled"])
        )
    )
    await db.commit()
    return result.rowcount


async def get_search_history(
    db: AsyncSession, limit: int = 10
) -> list[str]:
    result = await db.execute(
        select(SearchHistory.query)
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


async def clear_search_history(db: AsyncSession) -> int:
    result = await db.execute(delete(SearchHistory))
    await db.commit()
    return result.rowcount

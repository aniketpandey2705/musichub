from sqlalchemy.ext.asyncio import AsyncSession

from app.downloader.ytdlp_client import search_youtube
from app.models.models import SearchHistory
from app.schemas.search import SearchResponse, SearchResult
from app.utils.logger import logger


def _get_best_thumbnail(item: dict) -> str:
    thumbnails = item.get("thumbnails", [])
    if thumbnails:
        for thumb in reversed(thumbnails):
            url = thumb.get("url", "")
            if url:
                return url
    video_id = item.get("id", "")
    return f"https://i.ytimg.com/vi/{video_id}/mqdefault.jpg"


def _matches_duration(duration: int, duration_filter: str | None) -> bool:
    if not duration_filter:
        return True
    if duration_filter == "short":
        return duration < 4 * 60
    if duration_filter == "medium":
        return 4 * 60 <= duration <= 20 * 60
    if duration_filter == "long":
        return duration > 20 * 60
    return True


def _sort_results(results: list[SearchResult], sort: str) -> list[SearchResult]:
    if sort == "views":
        return sorted(results, key=lambda item: item.view_count or 0, reverse=True)
    if sort == "date":
        return sorted(results, key=lambda item: item.published_date or "", reverse=True)
    return results


async def search(
    query: str,
    limit: int,
    db: AsyncSession,
    user_id: int | None = None,
    duration_filter: str | None = None,
    upload_date_filter: str | None = None,
    sort: str = "relevance",
) -> SearchResponse:
    logger.info(f"Searching YouTube: '{query}' (limit={limit})")

    search_query = query if sort != "date" else f"{query}, newest"
    if upload_date_filter:
        search_query = f"{search_query}, uploaded {upload_date_filter}"
    raw = await search_youtube(search_query, limit)

    results: list[SearchResult] = []
    for item in raw:
        try:
            duration = int(item.get("duration") or 0)
            if not _matches_duration(duration, duration_filter):
                continue
            results.append(
                SearchResult(
                    video_id=item.get("id", ""),
                    title=item.get("title", "Unknown"),
                    channel=(
                        item.get("uploader")
                        or item.get("channel")
                        or "Unknown"
                    ),
                    thumbnail_url=_get_best_thumbnail(item),
                    duration=duration,
                    view_count=item.get("view_count"),
                    published_date=item.get("upload_date"),
                    url=(
                        item.get("webpage_url")
                        or f"https://youtube.com/watch?v={item.get('id', '')}"
                    ),
                )
            )
        except Exception as exc:
            logger.warning(f"Skipping malformed search result: {exc}")

    # Persist search query if authenticated
    if user_id is not None:
        try:
            db.add(SearchHistory(query=query, user_id=user_id))
            await db.commit()
        except Exception as exc:
            logger.warning(f"Failed to save search history: {exc}")
            await db.rollback()

    results = _sort_results(results, sort)
    return SearchResponse(results=results, query=query, total=len(results))

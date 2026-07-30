import asyncio
import httpx
import re
from datetime import date
from cachetools import TTLCache
from sqlalchemy.ext.asyncio import AsyncSession

from app.downloader.ytdlp_client import search_youtube
from app.models.models import SearchHistory
from app.schemas.search import SearchResponse, SearchResult, TrackPalette
from app.services.palette_service import get_palette_for_thumbnail
from app.utils.logger import logger
from app.config import settings

search_cache = TTLCache(maxsize=1000, ttl=3600)

quota_state = {
    "date": date.today(),
    "used": 0,
    "fallback_active": False
}
YOUTUBE_SEARCH_COST = 100

def _check_quota_reset():
    if quota_state["date"] < date.today():
        quota_state["date"] = date.today()
        quota_state["used"] = 0
        quota_state["fallback_active"] = False

def _parse_iso_duration(duration_str: str) -> int:
    match = re.match(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', duration_str)
    if not match:
        return 0
    h, m, s = match.groups()
    return int(h or 0) * 3600 + int(m or 0) * 60 + int(s or 0)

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

async def _search_youtube_api(query: str, limit: int) -> list[dict]:
    api_key = settings.YOUTUBE_API_KEY
    if not api_key:
        raise Exception("No API key configured")
    
    url = "https://www.googleapis.com/youtube/v3/search"
    params = {
        "part": "snippet",
        "q": query,
        "maxResults": limit,
        "type": "video",
        "key": api_key
    }
    async with httpx.AsyncClient() as client:
        resp = await client.get(url, params=params)
        if resp.status_code == 403:
            raise Exception("Quota exceeded")
        resp.raise_for_status()
        data = resp.json()
        
    items = data.get("items", [])
    if not items:
        return []
        
    video_ids = [item["id"]["videoId"] for item in items]
    
    stats_url = "https://www.googleapis.com/youtube/v3/videos"
    stats_params = {
        "part": "contentDetails,statistics",
        "id": ",".join(video_ids),
        "key": api_key
    }
    async with httpx.AsyncClient() as client:
        s_resp = await client.get(stats_url, params=stats_params)
        s_resp.raise_for_status()
        s_data = s_resp.json()
        
    stats_map = {item["id"]: item for item in s_data.get("items", [])}
    
    raw = []
    for item in items:
        vid = item["id"]["videoId"]
        snippet = item.get("snippet", {})
        stat_item = stats_map.get(vid, {})
        duration_str = stat_item.get("contentDetails", {}).get("duration", "PT0S")
        view_count = int(stat_item.get("statistics", {}).get("viewCount", 0))
        
        raw.append({
            "id": vid,
            "title": snippet.get("title", ""),
            "channel": snippet.get("channelTitle", ""),
            "thumbnails": [{"url": snippet.get("thumbnails", {}).get("high", {}).get("url", "")}],
            "duration": _parse_iso_duration(duration_str),
            "view_count": view_count,
            "upload_date": snippet.get("publishedAt", "")[:10].replace("-", ""),
            "webpage_url": f"https://youtube.com/watch?v={vid}"
        })
        
    return raw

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

    _check_quota_reset()

    cache_key = f"{query}_{limit}_{duration_filter}_{upload_date_filter}_{sort}"
    
    results: list[SearchResult] = []
    
    if cache_key in search_cache:
        logger.info(f"Returning cached search results for '{query}'")
        results = search_cache[cache_key]
    else:
        search_query = query if sort != "date" else f"{query}, newest"
        if upload_date_filter:
            search_query = f"{search_query}, uploaded {upload_date_filter}"
            
        raw = []
        if not quota_state["fallback_active"] and settings.YOUTUBE_API_KEY:
            try:
                raw = await _search_youtube_api(search_query, limit)
                quota_state["used"] += YOUTUBE_SEARCH_COST
                if quota_state["used"] >= 10000:
                    quota_state["fallback_active"] = True
            except Exception as e:
                logger.warning(f"YouTube API v3 failed: {e}. Falling back to yt-dlp.")
                quota_state["fallback_active"] = True
                raw = await search_youtube(search_query, limit)
        else:
            raw = await search_youtube(search_query, limit)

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
                        published_date=item.get("upload_date") or item.get("publishedAt"),
                        url=(
                            item.get("webpage_url")
                            or f"https://youtube.com/watch?v={item.get('id', '')}"
                        ),
                    )
                )
            except Exception as exc:
                logger.warning(f"Skipping malformed search result: {exc}")

        results = _sort_results(results, sort)
        search_cache[cache_key] = results

    # Persist search query if authenticated
    if user_id is not None:
        try:
            db.add(SearchHistory(query=query, user_id=user_id))
            await db.commit()
        except Exception as exc:
            logger.warning(f"Failed to save search history: {exc}")
            await db.rollback()

    # Enrich results with colour palettes (concurrent, capped to avoid timeout)
    results = await _enrich_with_palettes(results)

    return SearchResponse(results=results, query=query, total=len(results))


async def _enrich_with_palettes(results: list[SearchResult]) -> list[SearchResult]:
    """Concurrently fetch palettes for all results (max 10 parallel requests)."""
    sem = asyncio.Semaphore(10)

    async def _fetch(r: SearchResult) -> SearchResult:
        async with sem:
            try:
                colours = await get_palette_for_thumbnail(r.thumbnail_url)
                palette = TrackPalette(
                    primary=colours[0] if len(colours) > 0 else "#6b7fa3",
                    secondary=colours[1] if len(colours) > 1 else "#a3756b",
                    tertiary=colours[2] if len(colours) > 2 else None,
                    quaternary=colours[3] if len(colours) > 3 else None,
                )
                return r.model_copy(update={"palette": palette})
            except Exception as exc:
                logger.debug(f"Palette enrichment skipped for {r.video_id}: {exc}")
                return r

    enriched = await asyncio.gather(*[_fetch(r) for r in results])
    return list(enriched)

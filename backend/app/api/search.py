import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.search import (
    AlbumDetailResponse,
    ArtistDetailResponse,
    ChartsResponse,
    MusicSearchResponse,
    SearchResponse,
)
from app.services.search_service import search
from app.services.ytmusic import (
    get_ytmusic_album,
    get_ytmusic_artist,
    get_ytmusic_charts,
    get_ytmusic_suggestions,
    recommend_multi_seed,
    recommend_ytmusic_songs,
    search_ytmusic_albums,
    search_ytmusic_artists,
    search_ytmusic_songs,
)
from app.redis_client import get_cache, set_cache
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


@router.get("/music", response_model=MusicSearchResponse, dependencies=[Depends(rate_limit("search", limit=60, window_seconds=60))])
async def search_music_categories(
    q: str = Query(..., min_length=1, description="Search query"),
    type: str = Query("all", pattern="^(all|songs|artists|albums)$"),
    limit: int = Query(15, ge=1, le=30),
    duration: str | None = Query(None, pattern="^(short|medium|long)$"),
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
) -> MusicSearchResponse:
    """Unified YTMusic search supporting songs, artists, and albums."""
    songs = []
    artists = []
    albums = []

    if type == "all":
        song_res, artist_res, album_res = await asyncio.gather(
            search(query=q, limit=min(limit, 15), db=db, user_id=user.id if user else None, duration_filter=duration),
            asyncio.to_thread(search_ytmusic_artists, q, min(limit, 8)),
            asyncio.to_thread(search_ytmusic_albums, q, min(limit, 8)),
            return_exceptions=True,
        )
        songs = song_res.results if not isinstance(song_res, Exception) else []
        artists = artist_res if not isinstance(artist_res, Exception) else []
        albums = album_res if not isinstance(album_res, Exception) else []
    elif type == "songs":
        song_res = await search(query=q, limit=limit, db=db, user_id=user.id if user else None, duration_filter=duration)
        songs = song_res.results
    elif type == "artists":
        artists = await asyncio.to_thread(search_ytmusic_artists, q, limit)
    elif type == "albums":
        albums = await asyncio.to_thread(search_ytmusic_albums, q, limit)

    return MusicSearchResponse(query=q, songs=songs, artists=artists, albums=albums)


@router.get("/suggestions", response_model=list[str], dependencies=[Depends(rate_limit("search", limit=120, window_seconds=60))])
async def search_suggestions(q: str = Query(..., min_length=1)):
    """Autocomplete search suggestions from YTMusic."""
    return await asyncio.to_thread(get_ytmusic_suggestions, q)


@router.get("/artist/{channel_id}", response_model=ArtistDetailResponse)
async def get_artist_detail(channel_id: str, name: str | None = Query(None)):
    """Fetch artist details, top songs, albums, and singles."""
    cache_key = f"ytm:artist:{channel_id}"
    cached = await get_cache(cache_key)
    if cached:
        return ArtistDetailResponse(**cached)
    try:
        data = await asyncio.to_thread(get_ytmusic_artist, channel_id, name)
        await set_cache(cache_key, data, ttl_seconds=1800)
        return ArtistDetailResponse(**data)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to load artist: {exc}")


@router.get("/album/{browse_id}", response_model=AlbumDetailResponse)
async def get_album_detail(browse_id: str):
    """Fetch album metadata and playable tracklist."""
    cache_key = f"ytm:album:{browse_id}"
    cached = await get_cache(cache_key)
    if cached:
        return AlbumDetailResponse(**cached)
    try:
        data = await asyncio.to_thread(get_ytmusic_album, browse_id)
        await set_cache(cache_key, data, ttl_seconds=3600)
        return AlbumDetailResponse(**data)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to load album: {exc}")


@router.get("/charts", response_model=ChartsResponse)
async def get_top_charts(country: str = Query("ZZ", min_length=2, max_length=2)):
    """Fetch YTMusic Top Charts (songs & artists) for a country code ('ZZ' = Global)."""
    code = country.upper()
    cache_key = f"ytm:charts:{code}"
    cached = await get_cache(cache_key)
    if cached:
        return ChartsResponse(**cached)
    try:
        data = await asyncio.to_thread(get_ytmusic_charts, code)
        await set_cache(cache_key, data, ttl_seconds=1800)
        return ChartsResponse(**data)
    except Exception:
        return ChartsResponse(country=code, songs=[], artists=[])


@router.get("/featured-mix")
async def get_featured_mix():
    """Fetch curated recommended playlist tracks for the Featured Mix home section."""
    try:
        charts = await asyncio.to_thread(get_ytmusic_charts, "ZZ")
        tracks = charts.get("songs") or search_ytmusic_songs("Global Top Charts Hits Mix 2026", limit=15)
        return {
            "title": "Weekly Featured Mix",
            "subtitle": "Curated top charts & trending discoveries",
            "tracks": tracks[:15],
        }
    except Exception:
        return {
            "title": "Weekly Featured Mix",
            "subtitle": "Curated top charts & trending discoveries",
            "tracks": [],
        }


@router.get("/recommend")
async def get_recommendations(video_id: str = Query(..., min_length=1), limit: int = Query(20, ge=1, le=50)):
    """Fetch recommendations (similar songs) using YTMusic's radio feature."""
    try:
        results = await asyncio.to_thread(recommend_ytmusic_songs, video_id, limit)
        return {"tracks": results}
    except Exception:
        return {"tracks": []}


class MultiRecommendRequest(BaseModel):
    video_ids: list[str] = Field(default_factory=list, max_length=20)
    artists: list[str] = Field(default_factory=list, max_length=20)
    track_limit: int = Field(default=15, ge=1, le=30)
    album_limit: int = Field(default=10, ge=1, le=20)


@router.post("/recommend-multi")
async def get_multi_recommendations(payload: MultiRecommendRequest):
    """Fetch recommended songs and albums seeded by up to 20 top tracks."""
    try:
        return await asyncio.to_thread(
            recommend_multi_seed,
            payload.video_ids,
            payload.artists,
            payload.track_limit,
            payload.album_limit,
        )
    except Exception:
        return {"tracks": [], "albums": []}


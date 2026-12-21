from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.player import PlayRequest, PlayProgressUpdate, PlayStatus, HighlightCreate, HighlightResponse
from app.services.player_service import record_play, update_play_event
from app.api.deps import get_current_user
from app.models.models import User

router = APIRouter(prefix="/player", tags=["player"])


@router.post("", response_model=PlayStatus)
async def play(
    request: PlayRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PlayStatus:
    """Record a play session for history and return its event ID for progress updates."""
    event_id = await record_play(request, db, user.id)
    return PlayStatus(
        id="stream",
        video_id=request.video_id,
        title=request.title,
        channel=request.channel,
        thumbnail_url=request.thumbnail_url,
        duration=request.duration,
        session_date="",
        status="ready",
        progress=100.0,
        error_message=None,
        play_event_id=event_id,
        created_at=datetime.utcnow(),
    )


@router.patch("/events/{event_id}")
async def update_play_progress(
    event_id: int,
    payload: PlayProgressUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Update real listening duration, completed, and skipped flags on a PlayEvent."""
    updated = await update_play_event(db, user.id, event_id, payload)
    return {"updated": updated, "event_id": event_id}


@router.get("/lyrics/{video_id}")
async def get_lyrics(video_id: str, title: str = "", artist: str = ""):
    """Fetch track lyrics with LRCLIB time-synced support."""
    import asyncio
    from app.services.ytmusic import get_track_lyrics
    return await asyncio.to_thread(get_track_lyrics, video_id, title, artist)

@router.post("/{video_id}/highlights")
async def add_highlight(
    video_id: str,
    highlight: HighlightCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Mark a specific timestamp as liked/highlighted by the user."""
    from app.services.player_service import add_track_highlight
    success = await add_track_highlight(db, user.id, video_id, highlight.timestamp)
    return {"success": success}

@router.get("/{video_id}/highlights", response_model=list[HighlightResponse])
async def get_highlights(
    video_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get aggregated highlights for a track."""
    from app.services.player_service import get_track_highlights
    return await get_track_highlights(db, video_id, user.id)

@router.delete("/{video_id}/highlights/{timestamp}")
async def delete_highlight(
    video_id: str,
    timestamp: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Remove a specific timestamp highlight by the user."""
    from app.services.player_service import remove_track_highlight
    success = await remove_track_highlight(db, user.id, video_id, timestamp)
    return {"success": success}


@router.get("/jiosaavn/search")
async def search_jiosaavn(title: str = "", artist: str = "", duration: int = 0, limit: int = 8):
    """Return scored JioSaavn matches with direct aac.saavncdn.com URLs so the user can pick the right song."""
    import re
    import html
    import urllib.parse
    import httpx

    clean_title = (title or "").strip()
    if not clean_title:
        return {"results": []}

    clean_artist = re.sub(r"\s*-\s*Topic$", "", (artist or "").strip(), flags=re.IGNORECASE)
    safe_limit = max(1, min(12, int(limit or 8)))

    def _norm(s: str) -> str:
        s = html.unescape(s or "").lower()
        s = re.sub(r"\(.*?\)|\[.*?\]", " ", s)
        s = re.sub(r"[^a-z0-9\s]", " ", s)
        return re.sub(r"\s+", " ", s).strip()

    def _score(song: dict) -> float:
        score = 0.0
        t_raw = html.unescape(clean_title).lower()
        c_raw = html.unescape(song.get("title") or song.get("name") or "").lower()
        t_norm = _norm(clean_title)
        c_norm = _norm(song.get("title") or song.get("name") or "")
        if t_norm and c_norm:
            if c_norm == t_norm:
                score += 60
            elif t_norm in c_norm or c_norm in t_norm:
                score += 35
            else:
                words = [w for w in t_norm.split() if len(w) > 2]
                if words:
                    hits = sum(1 for w in words if w in c_norm)
                    score += (hits / len(words)) * 25

        junk_terms = (
            "karaoke",
            "instrumental",
            "nightcore",
            "slowed",
            "reverb",
            "hardstyle",
            "sped up",
            "8d",
            "tribute",
            "originally performed",
            "originally perfomed",
            "melody karaoke",
        )
        for term in junk_terms:
            if term in c_raw and term not in t_raw:
                score -= 60

        more = song.get("more_info") or {}
        artist_str = ""
        artist_map = more.get("artistMap") or {}
        primary = artist_map.get("primary_artists") or []
        if isinstance(primary, list) and primary:
            artist_str = " ".join(str(a.get("name") or "") for a in primary if isinstance(a, dict))
        if not artist_str:
            artist_str = str(song.get("subtitle") or "")

        a_norm = _norm(clean_artist)
        ca_norm = _norm(artist_str)
        if a_norm and ca_norm:
            awords = [w for w in a_norm.split() if len(w) > 2]
            if awords:
                hits = sum(1 for w in awords if w in ca_norm)
                score += (hits / len(awords)) * 25

        try:
            c_dur = int(more.get("duration") or 0)
        except Exception:
            c_dur = 0
        if c_dur > 0 and duration > 0:
            diff = abs(c_dur - duration)
            if diff <= 5:
                score += 15
            elif diff <= 15:
                score += 8
            elif diff > 45:
                score -= 15
        return score

    query = f"{clean_title} {clean_artist}".strip()
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        ),
        "Accept": "application/json",
    }

    out = []
    try:
        async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
            search_url = (
                "https://www.jiosaavn.com/api.php"
                "?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0"
                f"&n={safe_limit}&q={urllib.parse.quote(query)}"
            )
            r = await client.get(search_url)
            if r.status_code != 200:
                return {"results": []}
            results = r.json().get("results") or []
            if not isinstance(results, list) or not results:
                return {"results": []}

            scored = []
            for song in results:
                more = song.get("more_info") or {}
                if not more.get("encrypted_media_url"):
                    continue
                scored.append((_score(song), song))
            scored.sort(key=lambda item: item[0], reverse=True)

            for sc, song in scored[:safe_limit]:
                more = song.get("more_info") or {}
                enc = more["encrypted_media_url"]
                token_url = (
                    "https://www.jiosaavn.com/api.php"
                    "?__call=song.generateAuthToken&_format=json&_marker=0&api_version=4&ctx=web6dot0"
                    f"&bitrate=320&url={urllib.parse.quote(enc, safe='')}"
                )
                r2 = await client.get(token_url)
                if r2.status_code != 200:
                    continue
                auth_url = r2.json().get("auth_url")
                if not auth_url:
                    continue
                path = urllib.parse.urlparse(auth_url).path
                direct_url = f"https://aac.saavncdn.com{path}" if path else auth_url
                img = str(song.get("image") or "").replace("150x150", "500x500")
                primary = (more.get("artistMap") or {}).get("primary_artists") or []
                artist_label = (
                    ", ".join(str(a.get("name") or "") for a in primary if isinstance(a, dict) and a.get("name"))
                    or html.unescape(song.get("subtitle") or "")
                )
                out.append(
                    {
                        "id": str(song.get("id") or ""),
                        "title": html.unescape(song.get("title") or ""),
                        "artist": html.unescape(artist_label),
                        "album": html.unescape(more.get("album") or ""),
                        "image": img,
                        "duration": int(more.get("duration") or 0),
                        "url": direct_url,
                        "score": round(sc, 1),
                    }
                )
    except Exception:
        return {"results": []}

    return {"results": out}


@router.get("/jiosaavn/resolve")
async def resolve_jiosaavn(title: str = "", artist: str = "", duration: int = 0):
    """Resolve the best direct JioSaavn stream URL via JioSaavn's own web API."""
    data = await search_jiosaavn(title=title, artist=artist, duration=duration, limit=5)
    results = data.get("results") or []
    if not results or results[0].get("score", 0) < 20:
        return {"url": None}
    best = results[0]
    return {
        "url": best["url"],
        "title": best["title"],
        "artist": best["artist"],
        "duration": best["duration"],
        "score": best["score"],
    }

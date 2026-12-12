import json
import os
import re
import tempfile
from pathlib import Path
from typing import Any, Optional

from ytmusicapi import YTMusic

from app.config import settings
from app.downloader.source_errors import SourceError, classify_ytmusic_error
from app.utils.logger import logger

_ytmusic_client: Optional[YTMusic] = None
_temp_oauth_file: Optional[str] = None


def get_ytmusic_client() -> YTMusic:
    """Return the cached YTMusic client or initialize a new instance."""
    global _ytmusic_client, _temp_oauth_file
    if _ytmusic_client is not None:
        return _ytmusic_client

    auth_target: Any = None

    if settings.YTMUSIC_OAUTH_FILE and Path(settings.YTMUSIC_OAUTH_FILE).exists():
        auth_target = settings.YTMUSIC_OAUTH_FILE
        logger.info(f"Initializing YTMusic client using OAuth file at {auth_target}")
    elif settings.YTMUSIC_OAUTH_JSON:
        try:
            oauth_data = json.loads(settings.YTMUSIC_OAUTH_JSON)
            temp_fd, temp_path = tempfile.mkstemp(suffix="_oauth.json")
            with os.fdopen(temp_fd, "w") as f:
                json.dump(oauth_data, f)
            _temp_oauth_file = temp_path
            auth_target = temp_path
            logger.info("Initializing YTMusic client using inline YTMUSIC_OAUTH_JSON")
        except Exception as e:
            logger.error(f"Failed to parse YTMUSIC_OAUTH_JSON env variable: {e}")

    oauth_creds = None
    if settings.YTMUSIC_CLIENT_ID and settings.YTMUSIC_CLIENT_SECRET:
        try:
            from ytmusicapi.auth.oauth import OAuthCredentials
            oauth_creds = OAuthCredentials(
                client_id=settings.YTMUSIC_CLIENT_ID,
                client_secret=settings.YTMUSIC_CLIENT_SECRET,
            )
        except Exception as err:
            logger.warning(f"Could not build OAuthCredentials: {err}")

    try:
        if auth_target:
            _ytmusic_client = YTMusic(auth=auth_target, oauth_credentials=oauth_creds)
        else:
            logger.info("YTMUSIC_OAUTH_FILE/JSON not set or not found. Initializing unauthenticated YTMusic client.")
            _ytmusic_client = YTMusic()
        return _ytmusic_client
    except Exception as exc:
        classified = classify_ytmusic_error(exc)
        logger.critical(f"Failed to initialize authenticated YTMusic client: {classified}. Falling back to unauthenticated client.")
        try:
            _ytmusic_client = YTMusic()
            return _ytmusic_client
        except Exception as fallback_exc:
            raise classified from fallback_exc



def verify_ytmusic_startup() -> bool:
    """Startup verification check for ytmusicapi.

    Verifies client initialization and makes one lightweight search call.
    Fails loudly and logs clearly if auth is invalid or expired.
    """
    logger.info("Performing YTMusic startup check...")
    try:
        client = get_ytmusic_client()
        res = client.search("test", limit=1, filter="songs")
        logger.info(f"YTMusic startup check successful (retrieved {len(res)} result).")
        return True
    except Exception as exc:
        classified = classify_ytmusic_error(exc)
        logger.warning(
            f"Authenticated YTMusic startup check encountered error: {classified}. Testing unauthenticated fallback..."
        )
        try:
            fallback_client = YTMusic()
            res = fallback_client.search("test", limit=1, filter="songs")
            logger.info(f"YTMusic startup check successful via unauthenticated fallback (retrieved {len(res)} result).")
            return True
        except Exception as fallback_exc:
            logger.critical(
                f"YTMusic startup check FAILED loudly: [{classified.failure}] {classified.message}"
            )
            return False


def _parse_duration_seconds(duration_str: str | None) -> int:
    """Parse 'MM:SS' or 'HH:MM:SS' into total seconds."""
    if not duration_str:
        return 0
    try:
        parts = [int(p) for p in duration_str.strip().split(":")]
        if len(parts) == 1:
            return parts[0]
        if len(parts) == 2:
            return parts[0] * 60 + parts[1]
        if len(parts) == 3:
            return parts[0] * 3600 + parts[1] * 60 + parts[2]
        return 0
    except ValueError:
        return 0


def _extract_best_thumbnail(thumbnails: list[dict]) -> str:
    """Select the highest resolution thumbnail URL from YTMusic thumbnail objects."""
    if not thumbnails:
        return ""
    best = max(thumbnails, key=lambda t: t.get("width", 0))
    url = best.get("url", "")
    
    # For googleusercontent, stripping =w can cause 404s. Instead we force high-res square.
    if "googleusercontent.com" in url and "=w" in url:
        base = url.split("=w")[0]
        return f"{base}=w226-h226-l90-rj"
        
    # For ytimg, stripping =w might be safe, but let's just use what API provides
    if "=w" in url and "-h" in url and "ytimg.com" in url:
        url = url.split("=w")[0]
        
    return url

from functools import lru_cache
import threading

_artist_search_semaphore = threading.Semaphore(3)

@lru_cache(maxsize=200)
def get_artist_thumbnail(artist_name: str) -> str | None:
    """Fetch the thumbnail of an artist from YTMusic."""
    try:
        with _artist_search_semaphore:
            client = get_ytmusic_client()
            results = client.search(artist_name, filter="artists", limit=1)
            if results and len(results) > 0:
                thumbnails = results[0].get("thumbnails", [])
                return _extract_best_thumbnail(thumbnails)
    except Exception as e:
        logger.warning(f"Failed to fetch artist thumbnail for {artist_name}: {e}")
    return None


def search_ytmusic_songs(query: str, limit: int = 20) -> list[dict]:
    """Execute search on YTMusic, returning filtered song entries with rich metadata.

    Raises SourceError if the call fails.
    """
    raw_results: list[dict] = []
    try:
        client = get_ytmusic_client()
        raw_results = client.search(query, filter="songs", limit=limit)
    except Exception as exc:
        logger.warning(f"Authenticated YTMusic search failed ({exc}). Retrying with unauthenticated YTMusic client.")
        try:
            fallback_client = YTMusic()
            raw_results = fallback_client.search(query, filter="songs", limit=limit)
        except Exception as fallback_exc:
            raise classify_ytmusic_error(exc) from fallback_exc


    results: list[dict] = []
    for item in raw_results:
        try:
            video_id = item.get("videoId")
            if not video_id:
                continue

            artists_list = item.get("artists") or []
            artist_name = ", ".join(a.get("name", "") for a in artists_list if a.get("name"))
            if not artist_name:
                artist_name = item.get("author") or "Unknown Artist"

            album_info = item.get("album") or {}
            album_name = album_info.get("name") if isinstance(album_info, dict) else None

            thumbnails = item.get("thumbnails") or []
            thumbnail_url = _extract_best_thumbnail(thumbnails)
            if not thumbnail_url:
                thumbnail_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

            duration_sec = item.get("duration_seconds")
            if duration_sec is None:
                duration_sec = _parse_duration_seconds(item.get("duration"))

            results.append({
                "id": video_id,
                "title": item.get("title") or "Unknown Title",
                "channel": artist_name,
                "artist_name": artist_name,
                "album_name": album_name,
                "thumbnail_url": thumbnail_url,
                "thumbnails": [{"url": thumbnail_url}],
                "duration": int(duration_sec or 0),
                "view_count": None,
                "upload_date": None,
                "webpage_url": f"https://youtube.com/watch?v={video_id}",
            })
        except Exception as parse_exc:
            logger.warning(f"Error parsing YTMusic search result item: {parse_exc}")
            continue

    return results

def recommend_ytmusic_songs(video_id: str, limit: int = 20) -> list[dict]:
    """Fetch similar songs (radio) based on a video_id."""
    raw_results = []
    try:
        client = get_ytmusic_client()
        res = client.get_watch_playlist(videoId=video_id, limit=limit+5)
        raw_results = res.get("tracks", [])
    except Exception as exc:
        logger.warning(f"Authenticated YTMusic recommend failed ({exc}). Retrying with unauthenticated YTMusic client.")
        try:
            fallback_client = YTMusic()
            res = fallback_client.get_watch_playlist(videoId=video_id, limit=limit+5)
            raw_results = res.get("tracks", [])
        except Exception as fallback_exc:
            raise classify_ytmusic_error(exc) from fallback_exc

    results = []
    for item in raw_results:
        try:
            vid = item.get("videoId")
            if not vid:
                continue

            artists_list = item.get("artists") or []
            artist_name = ", ".join(a.get("name", "") for a in artists_list if a.get("name"))
            if not artist_name:
                artist_name = item.get("byline") or "Unknown Artist"

            album_info = item.get("album") or {}
            album_name = album_info.get("name") if isinstance(album_info, dict) else None

            thumbnails = item.get("thumbnails") or item.get("thumbnail") or []
            thumbnail_url = _extract_best_thumbnail(thumbnails)
            if not thumbnail_url:
                thumbnail_url = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"

            duration_sec = _parse_duration_seconds(item.get("length"))
            if duration_sec is None:
                duration_sec = 0

            results.append({
                "id": vid,
                "title": item.get("title") or "Unknown Title",
                "channel": artist_name,
                "artist_name": artist_name,
                "album_name": album_name,
                "thumbnail_url": thumbnail_url,
                "thumbnails": [{"url": thumbnail_url}],
                "duration": int(duration_sec or 0),
                "view_count": None,
                "upload_date": None,
                "webpage_url": f"https://youtube.com/watch?v={vid}",
            })
        except Exception as parse_exc:
            logger.warning(f"Error parsing YTMusic recommend result item: {parse_exc}")
            
    # Exclude exact seed track
    results = [r for r in results if r["id"] != video_id]
    return results[:limit]


def recommend_multi_seed(
    video_ids: list[str],
    artists: list[str] | None = None,
    track_limit: int = 15,
    album_limit: int = 10,
) -> dict:
    """Recommend songs and albums using up to 20 top seed tracks and their artists."""
    from concurrent.futures import ThreadPoolExecutor

    clean_ids: list[str] = []
    seen_input: set[str] = set()
    for vid in video_ids[:20]:
        v = (vid or "").strip()
        if v and v not in seen_input:
            seen_input.add(v)
            clean_ids.append(v)

    if not clean_ids:
        return {"tracks": [], "albums": []}

    # Pick up to 6 diverse seeds spread across the top 20 (prioritizing distinct artists)
    artist_list = [a.strip() for a in (artists or []) if a and a.strip()]
    chosen_seeds: list[str] = []
    used_artists: set[str] = set()
    for idx, vid in enumerate(clean_ids):
        art = artist_list[idx].lower() if idx < len(artist_list) else ""
        if art and art not in used_artists:
            used_artists.add(art)
            chosen_seeds.append(vid)
        if len(chosen_seeds) >= 6:
            break

    if len(chosen_seeds) < min(6, len(clean_ids)):
        step = max(1, len(clean_ids) // 6)
        for vid in clean_ids[::step]:
            if vid not in chosen_seeds:
                chosen_seeds.append(vid)
            if len(chosen_seeds) >= 6:
                break

    def _fetch_radio(vid: str) -> list[dict]:
        try:
            client = get_ytmusic_client()
            res = client.get_watch_playlist(videoId=vid, limit=20)
            return res.get("tracks", []) or []
        except Exception:
            try:
                res = YTMusic().get_watch_playlist(videoId=vid, limit=20)
                return res.get("tracks", []) or []
            except Exception:
                return []

    radio_batches: list[list[dict]] = []
    with ThreadPoolExecutor(max_workers=min(5, len(chosen_seeds))) as pool:
        radio_batches = list(pool.map(_fetch_radio, chosen_seeds))

    track_scores: dict[str, dict] = {}
    album_candidates: dict[str, dict] = {}

    for batch in radio_batches:
        for pos, item in enumerate(batch):
            vid = item.get("videoId")
            if not vid or vid in seen_input:
                continue

            artists_meta = item.get("artists") or []
            artist_name = ", ".join(a.get("name", "") for a in artists_meta if isinstance(a, dict) and a.get("name"))
            if not artist_name:
                artist_name = item.get("byline") or "Unknown Artist"

            thumbnails = item.get("thumbnails") or item.get("thumbnail") or []
            thumb = _extract_best_thumbnail(thumbnails) or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
            duration_sec = _parse_duration_seconds(item.get("length")) or 0

            album_info = item.get("album") or {}
            album_name = album_info.get("name") if isinstance(album_info, dict) else None
            album_id = album_info.get("id") if isinstance(album_info, dict) else None

            if album_id and album_name and album_id not in album_candidates:
                album_candidates[album_id] = {
                    "browse_id": album_id,
                    "title": album_name,
                    "artist": artist_name,
                    "year": None,
                    "type": "Album",
                    "thumbnail_url": thumb,
                    "_hits": 1,
                }
            elif album_id and album_id in album_candidates:
                album_candidates[album_id]["_hits"] += 1

            if vid not in track_scores:
                track_scores[vid] = {
                    "id": vid,
                    "title": item.get("title") or "Unknown Title",
                    "channel": artist_name,
                    "artist_name": artist_name,
                    "album_name": album_name,
                    "thumbnail_url": thumb,
                    "thumbnails": [{"url": thumb}],
                    "duration": int(duration_sec),
                    "view_count": None,
                    "upload_date": None,
                    "webpage_url": f"https://youtube.com/watch?v={vid}",
                    "_score": 100 - pos,
                }
            else:
                # Boost tracks recommended across multiple top-20 seeds
                track_scores[vid]["_score"] += 120 - pos

    ranked_tracks = sorted(track_scores.values(), key=lambda t: t["_score"], reverse=True)[:track_limit]
    for t in ranked_tracks:
        t.pop("_score", None)

    # Enrich album recommendations using top distinct artists if needed
    unique_artist_queries: list[str] = []
    seen_art_q: set[str] = set()
    for a in artist_list:
        key = a.lower()
        if key not in seen_art_q and key != "unknown artist":
            seen_art_q.add(key)
            unique_artist_queries.append(a)
        if len(unique_artist_queries) >= 3:
            break

    if unique_artist_queries:
        def _fetch_albums(artist_q: str) -> list[dict]:
            try:
                return search_ytmusic_albums(artist_q, limit=4)
            except Exception:
                return []

        with ThreadPoolExecutor(max_workers=len(unique_artist_queries)) as pool:
            for albs in pool.map(_fetch_albums, unique_artist_queries):
                for alb in albs:
                    bid = alb.get("browse_id")
                    if bid and bid not in album_candidates:
                        album_candidates[bid] = {**alb, "_hits": 2}

    ranked_albums = sorted(album_candidates.values(), key=lambda a: a.get("_hits", 0), reverse=True)[:album_limit]
    for a in ranked_albums:
        a.pop("_hits", None)

    return {"tracks": ranked_tracks, "albums": ranked_albums}

def _clean_track_title(title: str) -> str:
    """Clean track title by stripping YouTube metadata junk."""
    if not title:
        return ""
    cleaned = re.sub(r'[\(\[\{](?:official|lyric|lyrics|video|audio|hd|4k|remastered|explicit|live|visualizer|mv|music video).*?[\)\]\}]', '', title, flags=re.IGNORECASE)
    cleaned = re.sub(r'\b(?:ft|feat)\.?:?.*$', '', cleaned, flags=re.IGNORECASE)
    return cleaned.strip(' -_|[]()')


def _clean_artist_name(artist: str) -> str:
    """Clean artist name by removing channel suffixes."""
    if not artist:
        return ""
    cleaned = re.sub(r'\b(?:vevo|- topic|official|music)\b', '', artist, flags=re.IGNORECASE)
    return cleaned.strip(' -_|[]()')


def get_track_lyrics(video_id: str, title: str = "", artist: str = "") -> dict:
    """Fetch track lyrics with LRCLIB synced lyrics support and YTMusic fallback."""
    search_title = title
    search_artist = artist

    # 1. First attempt to fetch millisecond-accurate synced LRC lyrics from LRCLIB
    try:
        if not search_title:
            unauth = YTMusic()
            playlist = unauth.get_watch_playlist(video_id)
            tracks = playlist.get("tracks") or []
            if tracks:
                search_title = tracks[0].get("title", "")
                search_artist = tracks[0].get("byline", "")

        clean_title = _clean_track_title(search_title)
        clean_artist = _clean_artist_name(search_artist)

        if clean_title:
            import httpx
            # A. Try exact match on LRCLIB
            resp = httpx.get(
                "https://lrclib.net/api/get",
                params={"track_name": clean_title, "artist_name": clean_artist},
                timeout=4.0
            )
            if resp.status_code == 200:
                data = resp.json()
                synced = data.get("syncedLyrics")
                if synced:
                    return {"lyrics": synced, "source": "lrclib", "synced": True}
                plain = data.get("plainLyrics")
                if plain:
                    return {"lyrics": plain, "source": "lrclib", "synced": False}

            # B. Fallback to LRCLIB search query endpoint if exact match 404s
            search_query = f"{clean_title} {clean_artist}".strip()
            resp_search = httpx.get(
                "https://lrclib.net/api/search",
                params={"q": search_query},
                timeout=4.0
            )
            if resp_search.status_code == 200:
                items = resp_search.json()
                if isinstance(items, list) and len(items) > 0:
                    top_match = items[0]
                    synced = top_match.get("syncedLyrics")
                    if synced:
                        return {"lyrics": synced, "source": "lrclib", "synced": True}
                    plain = top_match.get("plainLyrics")
                    if plain:
                        return {"lyrics": plain, "source": "lrclib", "synced": False}
    except Exception as lrc_err:
        logger.debug(f"LRCLIB synced lyrics lookup skipped/failed for {video_id}: {lrc_err}")

    # 2. Fallback to YTMusic lyrics
    try:
        client = get_ytmusic_client()
        watch_playlist = client.get_watch_playlist(video_id)
        lyrics_id = watch_playlist.get("lyrics")
        if not lyrics_id:
            return {"lyrics": None, "source": None, "synced": False}
        lyrics_data = client.get_lyrics(lyrics_id)
        return {
            "lyrics": lyrics_data.get("lyrics"),
            "source": lyrics_data.get("source"),
            "synced": False,
        }
    except Exception as exc:
        logger.warning(f"Failed to fetch lyrics for {video_id} with client: {exc}. Trying unauthenticated fallback...")
        try:
            unauth = YTMusic()
            watch_playlist = unauth.get_watch_playlist(video_id)
            lyrics_id = watch_playlist.get("lyrics")
            if not lyrics_id:
                return {"lyrics": None, "source": None, "synced": False}
            lyrics_data = unauth.get_lyrics(lyrics_id)
            return {
                "lyrics": lyrics_data.get("lyrics"),
                "source": lyrics_data.get("source"),
                "synced": False,
            }
        except Exception as fallback_exc:
            logger.warning(f"Failed to fetch lyrics for {video_id}: {fallback_exc}")
            return {"lyrics": None, "source": None, "synced": False}


def _run_ytmusic(fn):
    """Run a YTMusic callable with authenticated client and unauthenticated fallback."""
    try:
        return fn(get_ytmusic_client())
    except Exception as exc:
        logger.warning(f"Authenticated YTMusic call failed ({exc}). Retrying unauthenticated.")
        try:
            return fn(YTMusic())
        except Exception as fallback_exc:
            raise classify_ytmusic_error(exc) from fallback_exc


def _normalize_track_item(
    item: dict,
    fallback_album: str | None = None,
    fallback_thumbnail: str = "",
) -> dict | None:
    """Normalize a YTMusic song/track dictionary into a SearchResult-compatible dict."""
    video_id = item.get("videoId")
    if not video_id:
        return None

    artists_list = item.get("artists") or []
    artist_name = ", ".join(a.get("name", "") for a in artists_list if isinstance(a, dict) and a.get("name"))
    if not artist_name:
        artist_name = item.get("artist") or item.get("author") or "Unknown Artist"

    album_info = item.get("album")
    if isinstance(album_info, dict):
        album_name = album_info.get("name")
    elif isinstance(album_info, str):
        album_name = album_info
    else:
        album_name = fallback_album

    thumbnails = item.get("thumbnails") or []
    thumbnail_url = _extract_best_thumbnail(thumbnails) or fallback_thumbnail
    if not thumbnail_url:
        thumbnail_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

    duration_sec = item.get("duration_seconds")
    if duration_sec is None:
        duration_sec = _parse_duration_seconds(item.get("duration"))

    return {
        "video_id": video_id,
        "id": video_id,
        "title": item.get("title") or "Unknown Title",
        "channel": artist_name,
        "artist_name": artist_name,
        "album_name": album_name,
        "thumbnail_url": thumbnail_url,
        "duration": int(duration_sec or 0),
        "view_count": None,
        "published_date": None,
        "url": f"https://youtube.com/watch?v={video_id}",
    }


def search_ytmusic_artists(query: str, limit: int = 15) -> list[dict]:
    """Search for artists on YTMusic."""
    raw = _run_ytmusic(lambda c: c.search(query, filter="artists", limit=limit))
    results: list[dict] = []
    for item in raw:
        browse_id = item.get("browseId")
        if not browse_id:
            continue
        name = item.get("artist") or item.get("title") or "Unknown Artist"
        thumb = _extract_best_thumbnail(item.get("thumbnails") or [])
        results.append({
            "browse_id": browse_id,
            "name": name,
            "subscribers": item.get("subscribers"),
            "thumbnail_url": thumb,
        })
    return results


def search_ytmusic_albums(query: str, limit: int = 15) -> list[dict]:
    """Search for albums on YTMusic."""
    raw = _run_ytmusic(lambda c: c.search(query, filter="albums", limit=limit))
    results: list[dict] = []
    for item in raw:
        browse_id = item.get("browseId")
        if not browse_id:
            continue
        artists_list = item.get("artists") or []
        artist_name = ", ".join(a.get("name", "") for a in artists_list if isinstance(a, dict) and a.get("name")) or "Unknown Artist"
        thumb = _extract_best_thumbnail(item.get("thumbnails") or [])
        results.append({
            "browse_id": browse_id,
            "title": item.get("title") or "Unknown Album",
            "artist": artist_name,
            "year": str(item.get("year")) if item.get("year") else None,
            "type": item.get("type") or "Album",
            "thumbnail_url": thumb,
        })
    return results


def get_ytmusic_artist(channel_id: str, fallback_name: str | None = None) -> dict:
    """Fetch full artist profile, top songs, albums, and singles."""
    try:
        data = _run_ytmusic(lambda c: c.get_artist(channel_id))
    except Exception as exc:
        if fallback_name:
            logger.warning(f"get_artist({channel_id}) failed ({exc}); falling back to search for '{fallback_name}'")
            raw_songs = search_ytmusic_songs(fallback_name, limit=15)
            songs = [
                {
                    "video_id": s["id"],
                    "title": s["title"],
                    "channel": s["channel"],
                    "thumbnail_url": s["thumbnail_url"],
                    "duration": s["duration"],
                    "view_count": s.get("view_count"),
                    "published_date": s.get("upload_date"),
                    "url": s["webpage_url"],
                }
                for s in raw_songs
            ]
            albums = search_ytmusic_albums(fallback_name, limit=10)
            return {
                "channel_id": channel_id,
                "name": fallback_name,
                "description": None,
                "subscribers": None,
                "views": None,
                "thumbnail_url": get_artist_thumbnail(fallback_name) or "",
                "songs": songs,
                "albums": albums,
                "singles": [],
            }
        raise

    thumb = _extract_best_thumbnail(data.get("thumbnails") or [])

    songs: list[dict] = []
    songs_section = data.get("songs") or {}
    for item in songs_section.get("results") or []:
        norm = _normalize_track_item(item)
        if norm:
            songs.append(norm)

    # If get_artist returned a songs playlist browseId with few/no inline results, fetch it
    if len(songs) < 5 and songs_section.get("browseId"):
        try:
            pl = _run_ytmusic(lambda c: c.get_playlist(songs_section["browseId"], limit=15))
            seen_ids = {s["video_id"] for s in songs}
            for item in pl.get("tracks") or []:
                norm = _normalize_track_item(item)
                if norm and norm["video_id"] not in seen_ids:
                    songs.append(norm)
                    seen_ids.add(norm["video_id"])
        except Exception:
            pass

    def _parse_releases(key: str, default_type: str) -> list[dict]:
        items: list[dict] = []
        for rel in (data.get(key) or {}).get("results") or []:
            bid = rel.get("browseId")
            if not bid:
                continue
            items.append({
                "browse_id": bid,
                "title": rel.get("title") or "Unknown",
                "artist": data.get("name") or "Unknown Artist",
                "year": str(rel.get("year")) if rel.get("year") else None,
                "type": rel.get("type") or default_type,
                "thumbnail_url": _extract_best_thumbnail(rel.get("thumbnails") or []),
            })
        return items

    albums = _parse_releases("albums", "Album")
    singles = _parse_releases("singles", "Single")
    artist_name = data.get("name") or fallback_name or "Unknown Artist"

    if not albums and artist_name != "Unknown Artist":
        try:
            albums = search_ytmusic_albums(artist_name, limit=10)
        except Exception:
            pass

    return {
        "channel_id": channel_id,
        "name": artist_name,
        "description": data.get("description"),
        "subscribers": data.get("subscribers"),
        "views": data.get("views"),
        "thumbnail_url": thumb,
        "songs": songs,
        "albums": albums,
        "singles": singles,
    }


def get_ytmusic_album(browse_id: str) -> dict:
    """Fetch album metadata and playable tracks."""
    data = _run_ytmusic(lambda c: c.get_album(browse_id))
    thumb = _extract_best_thumbnail(data.get("thumbnails") or [])
    album_title = data.get("title") or "Unknown Album"
    artists_list = data.get("artists") or []
    artist_name = ", ".join(a.get("name", "") for a in artists_list if isinstance(a, dict) and a.get("name")) or "Unknown Artist"

    tracks: list[dict] = []
    for item in data.get("tracks") or []:
        norm = _normalize_track_item(item, fallback_album=album_title, fallback_thumbnail=thumb)
        if norm:
            tracks.append(norm)

    return {
        "browse_id": browse_id,
        "title": album_title,
        "type": data.get("type") or "Album",
        "artist": artist_name,
        "year": str(data.get("year")) if data.get("year") else None,
        "track_count": data.get("trackCount") or len(tracks),
        "duration": data.get("duration"),
        "thumbnail_url": thumb,
        "tracks": tracks,
    }


def get_ytmusic_charts(country: str = "ZZ") -> dict:
    """Fetch top songs and top artists charts for a country ('ZZ' = Global)."""
    charts = _run_ytmusic(lambda c: c.get_charts(country=country))

    artists: list[dict] = []
    for a in charts.get("artists") or []:
        bid = a.get("browseId")
        if not bid:
            continue
        artists.append({
            "browse_id": bid,
            "name": a.get("title") or "Unknown Artist",
            "subscribers": a.get("subscribers"),
            "rank": str(a.get("rank")) if a.get("rank") is not None else None,
            "trend": a.get("trend"),
            "thumbnail_url": _extract_best_thumbnail(a.get("thumbnails") or []),
        })

    songs: list[dict] = []
    # Try direct 'songs' section if present, otherwise resolve top chart video/song playlist
    chart_songs_items = (charts.get("songs") or {}).get("items") or []
    if chart_songs_items:
        for item in chart_songs_items[:25]:
            norm = _normalize_track_item(item)
            if norm:
                songs.append(norm)
    else:
        video_playlists = charts.get("videos") or []
        if video_playlists:
            playlist_id = video_playlists[0].get("playlistId")
            if playlist_id:
                try:
                    pl = _run_ytmusic(lambda c: c.get_playlist(playlist_id, limit=25))
                    for item in pl.get("tracks") or []:
                        norm = _normalize_track_item(item)
                        if norm:
                            songs.append(norm)
                except Exception as exc:
                    logger.warning(f"Failed to resolve chart playlist {playlist_id}: {exc}")

    return {
        "country": country,
        "songs": songs,
        "artists": artists[:20],
    }


def get_ytmusic_suggestions(query: str) -> list[str]:
    """Fetch search autocomplete suggestions from YTMusic."""
    if not query.strip():
        return []
    try:
        res = _run_ytmusic(lambda c: c.get_search_suggestions(query, detailed_runs=False))
        return [s for s in res if isinstance(s, str)][:8]
    except Exception as exc:
        logger.warning(f"Failed to fetch search suggestions for '{query}': {exc}")
        return []




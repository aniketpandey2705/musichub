"""
Service for importing playlists from YouTube Music and Spotify.

YT Music:  Uses ytmusicapi.get_playlist() for direct track data.
Spotify:   Fetches from Spotify's public embed/oEmbed endpoint, then
           searches each track on YTMusic to find a matching video_id.
"""

import re
import json
from typing import AsyncGenerator

import httpx

from app.services.ytmusic import (
    get_ytmusic_client,
    _extract_best_thumbnail,
    _parse_duration_seconds,
)
from app.utils.logger import logger


# ---------------------------------------------------------------------------
# URL parsing helpers
# ---------------------------------------------------------------------------

YT_MUSIC_PLAYLIST_RE = re.compile(
    r"(?:music\.youtube\.com/playlist\?list=|youtube\.com/playlist\?list=)"
    r"([A-Za-z0-9_-]+)"
)

SPOTIFY_PLAYLIST_RE = re.compile(
    r"open\.spotify\.com/playlist/([A-Za-z0-9]+)"
)


def detect_source(url: str) -> tuple[str, str]:
    """Return (source, playlist_id) or raise ValueError."""
    m = YT_MUSIC_PLAYLIST_RE.search(url)
    if m:
        return "youtube", m.group(1)
    m = SPOTIFY_PLAYLIST_RE.search(url)
    if m:
        return "spotify", m.group(1)
    raise ValueError("Unsupported URL. Paste a YouTube Music or Spotify playlist link.")


# ---------------------------------------------------------------------------
# YouTube Music import  (fast — single API call)
# ---------------------------------------------------------------------------

async def import_youtube_playlist(playlist_id: str) -> AsyncGenerator[dict, None]:
    """Yield SSE-friendly dicts as we process a YT Music playlist."""
    from ytmusicapi import YTMusic

    yield {"type": "status", "message": "Fetching YouTube Music playlist…"}

    try:
        client = get_ytmusic_client()
        data = client.get_playlist(playlist_id, limit=500)
    except Exception as exc:
        logger.error(f"Failed to fetch YT Music playlist {playlist_id}: {exc}")
        # Try unauthenticated fallback
        try:
            fallback = YTMusic()
            data = fallback.get_playlist(playlist_id, limit=500)
        except Exception as fallback_exc:
            yield {"type": "error", "message": f"Could not fetch playlist: {fallback_exc}"}
            return

    title = data.get("title", "Imported Playlist")
    raw_tracks = data.get("tracks") or []
    total = len(raw_tracks)

    yield {"type": "info", "title": title, "total": total}

    tracks = []
    for i, item in enumerate(raw_tracks):
        video_id = item.get("videoId")
        if not video_id:
            yield {"type": "skip", "index": i + 1, "total": total, "reason": "no video ID"}
            continue

        artists_list = item.get("artists") or []
        artist_name = ", ".join(a.get("name", "") for a in artists_list if a.get("name"))
        if not artist_name:
            artist_name = "Unknown Artist"

        thumbnails = item.get("thumbnails") or []
        thumbnail_url = _extract_best_thumbnail(thumbnails)
        if not thumbnail_url:
            thumbnail_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

        duration_sec = item.get("duration_seconds")
        if duration_sec is None:
            duration_sec = _parse_duration_seconds(item.get("duration"))

        track_title = item.get("title") or "Unknown"
        tracks.append({
            "video_id": video_id,
            "title": track_title,
            "channel": artist_name,
            "thumbnail_url": thumbnail_url,
            "duration": int(duration_sec or 0),
        })

        yield {
            "type": "match",
            "index": i + 1,
            "total": total,
            "title": track_title,
            "artist": artist_name,
            "status": "ok",
        }

    yield {"type": "done", "title": title, "tracks": tracks, "matched": len(tracks), "total": total}


# ---------------------------------------------------------------------------
# Spotify import  (slower — needs search per track)
# ---------------------------------------------------------------------------

async def _fetch_spotify_tracks(playlist_id: str) -> tuple[str, list[dict]]:
    """Fetch tracks from a public Spotify playlist using the embed page scraping approach."""
    embed_url = f"https://open.spotify.com/embed/playlist/{playlist_id}"
    
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
        resp = await client.get(embed_url, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        })
        resp.raise_for_status()
    
    html = resp.text
    
    # The embed page contains a <script id="__NEXT_DATA__"> with JSON
    match = re.search(r'<script\s+id="__NEXT_DATA__"\s+type="application/json">(.*?)</script>', html, re.DOTALL)
    if not match:
        # Fallback: try oEmbed API for title at least
        raise ValueError("Could not parse Spotify embed page. The playlist may be private.")
    
    try:
        next_data = json.loads(match.group(1))
        # Navigate the Next.js data structure
        entity = next_data.get("props", {}).get("pageProps", {}).get("state", {}).get("data", {}).get("entity", {})
        playlist_title = entity.get("name", "Spotify Import")
        
        tracks_list = []
        for item in entity.get("trackList", []):
            track_title = item.get("title", "")
            # subtitle usually has the artist(s)
            track_artist = item.get("subtitle", "")
            if track_title:
                tracks_list.append({"title": track_title, "artist": track_artist})
        
        if not tracks_list:
            raise ValueError("No tracks found in the Spotify playlist.")
        
        return playlist_title, tracks_list
    except (KeyError, json.JSONDecodeError) as e:
        raise ValueError(f"Failed to parse Spotify data: {e}")


async def import_spotify_playlist(playlist_id: str) -> AsyncGenerator[dict, None]:
    """Yield SSE-friendly dicts as we match Spotify tracks on YTMusic."""
    from ytmusicapi import YTMusic

    yield {"type": "status", "message": "Fetching Spotify playlist…"}

    try:
        title, spotify_tracks = await _fetch_spotify_tracks(playlist_id)
    except Exception as exc:
        yield {"type": "error", "message": str(exc)}
        return

    total = len(spotify_tracks)
    yield {"type": "info", "title": title, "total": total}

    client = get_ytmusic_client()
    matched_tracks = []

    for i, sp_track in enumerate(spotify_tracks):
        query = f"{sp_track['title']} {sp_track['artist']}"
        yield {
            "type": "searching",
            "index": i + 1,
            "total": total,
            "title": sp_track["title"],
            "artist": sp_track["artist"],
        }

        try:
            results = client.search(query, filter="songs", limit=1)
        except Exception:
            # Fallback to unauthenticated
            try:
                fallback = YTMusic()
                results = fallback.search(query, filter="songs", limit=1)
            except Exception:
                results = []

        if results:
            best = results[0]
            video_id = best.get("videoId")
            if video_id:
                artists_list = best.get("artists") or []
                artist_name = ", ".join(a.get("name", "") for a in artists_list if a.get("name")) or "Unknown"
                thumbnails = best.get("thumbnails") or []
                thumbnail_url = _extract_best_thumbnail(thumbnails)
                if not thumbnail_url:
                    thumbnail_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
                duration_sec = best.get("duration_seconds") or _parse_duration_seconds(best.get("duration"))

                matched_tracks.append({
                    "video_id": video_id,
                    "title": best.get("title") or sp_track["title"],
                    "channel": artist_name,
                    "thumbnail_url": thumbnail_url,
                    "duration": int(duration_sec or 0),
                })

                yield {
                    "type": "match",
                    "index": i + 1,
                    "total": total,
                    "title": best.get("title") or sp_track["title"],
                    "artist": artist_name,
                    "status": "ok",
                }
                continue

        yield {
            "type": "match",
            "index": i + 1,
            "total": total,
            "title": sp_track["title"],
            "artist": sp_track["artist"],
            "status": "not_found",
        }

    yield {"type": "done", "title": title, "tracks": matched_tracks, "matched": len(matched_tracks), "total": total}

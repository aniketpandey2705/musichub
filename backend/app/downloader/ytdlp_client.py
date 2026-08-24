import asyncio
import os
import shutil
import tempfile
import functools
import time
from pathlib import Path
from typing import Callable, Optional

import yt_dlp
import httpx

from app.config import DOWNLOADS_PATH, settings
from app.utils.logger import logger
from app.redis_client import get_cache, set_cache, delete_cache, acquire_semaphore, release_semaphore, set_circuit_breaker, is_circuit_breaker_active
from app.http_client import get_http_client


cookies_file_setting = settings.ytdlp_cookies_file
oauth_file_setting = settings.YTDLP_OAUTH_FILE


def _get_writable_cookies_file() -> Optional[str]:
    if not cookies_file_setting:
        return None
    p = Path(cookies_file_setting).expanduser().resolve()
    if not p.exists():
        logger.warning(f"YTDLP_COOKIES_FILE path '{cookies_file_setting}' does not exist (resolved to '{p}')!")
        return None

    try:
        writable_path = Path(tempfile.gettempdir()) / "ytdlp_cookies.txt"
        if not writable_path.exists() or p.stat().st_mtime > writable_path.stat().st_mtime:
            shutil.copyfile(p, writable_path)
            logger.info(f"Copied cookies file to writable path: {writable_path}")
        return str(writable_path)
    except Exception as e:
        logger.warning(f"Could not copy cookies file to temp path: {e}")
        return str(p)


def _get_writable_oauth_file() -> Optional[str]:
    if not oauth_file_setting:
        return None
    p = Path(oauth_file_setting).expanduser().resolve()
    if not p.exists():
        logger.warning(f"YTDLP_OAUTH_FILE path '{oauth_file_setting}' does not exist (resolved to '{p}')!")
        return None

    try:
        writable_path = Path(tempfile.gettempdir()) / "youtube-oauth2.json"
        if not writable_path.exists() or p.stat().st_mtime > writable_path.stat().st_mtime:
            shutil.copyfile(p, writable_path)
            logger.info(f"Copied OAuth file to writable path: {writable_path}")
        return str(writable_path)
    except Exception as e:
        logger.warning(f"Could not copy OAuth file to temp path: {e}")
        return str(p)


def _add_cookies(opts: dict) -> dict:
    c_file = _get_writable_cookies_file()
    if c_file and Path(c_file).exists():
        opts["cookiefile"] = c_file

    opts["extractor_args"] = {
        "youtube": {
            "player_client": ["web", "mweb", "android", "ios", "tv"]
        }
    }
    return opts


def _build_search_opts() -> dict:
    return _add_cookies({
        "quiet": True,
        "no_warnings": True,
        "extract_flat": "in_playlist",
        "skip_download": True,
        "noplaylist": True,
    })


def _build_download_opts(
    download_id: str,
    fmt: str,
    progress_hook: Callable,
    out_dir: Path,
    cancel_checker: Optional[Callable[[], bool]] = None,
) -> dict:
    """Build yt-dlp options for a given format.

    MP3 and M4A: embed album art + title/artist metadata.
    webm: no post-processing (fastest; used for in-app playback).
    """
    output_template = str(out_dir / f"{download_id}.%(ext)s")

    def guarded_hook(d: dict) -> None:
        if cancel_checker and cancel_checker():
            raise yt_dlp.utils.DownloadError("Download cancelled by user")
        progress_hook(d)

    base = _add_cookies({
        "progress_hooks": [guarded_hook],
        "postprocessor_hooks": [guarded_hook],
        "quiet": True,
        "no_warnings": True,
        "outtmpl": output_template,
    })

    if fmt == "mp3":
        return {
            **base,
            "format": "bestaudio/best",
            "writethumbnail": True,
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": "320",
                },
                {
                    "key": "EmbedThumbnail",
                    "already_have_thumbnail": False,
                },
                {
                    "key": "FFmpegMetadata",
                    "add_metadata": True,
                },
            ],
        }

    elif fmt == "m4a":
        return {
            **base,
            "format": "bestaudio[ext=m4a]/bestaudio/best",
            "writethumbnail": True,
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "m4a",
                },
                {
                    "key": "EmbedThumbnail",
                    "already_have_thumbnail": False,
                },
                {
                    "key": "FFmpegMetadata",
                    "add_metadata": True,
                },
            ],
        }

    else:  # 'webm' — no conversion, fastest for in-app playback
        return {
            **base,
            "format": "bestaudio/best",
        }


async def search_youtube(query: str, limit: int = 20) -> list[dict]:
    """Search YouTube using yt-dlp extract_flat."""
    search_query = f"ytsearch{limit}:{query}"
    opts = _build_search_opts()

    def _search() -> list[dict]:
        with yt_dlp.YoutubeDL(opts) as ydl:
            try:
                info = ydl.extract_info(search_query, download=False)
                if not info or "entries" not in info:
                    return []
                return [e for e in info["entries"] if e is not None]
            except Exception as e:
                logger.error(f"Search error: {e}")
                raise e

    loop = asyncio.get_event_loop()
    try:
        return await loop.run_in_executor(None, _search)
    except Exception as e:
        logger.error(f"Search error: {e}")
        return []


async def download_audio(
    video_id: str,
    download_id: str,
    fmt: str,
    progress_callback: Callable[[dict], None],
    output_dir: Optional[Path] = None,
    cancel_checker: Optional[Callable[[], bool]] = None,
) -> Path:
    """Download audio from YouTube with automatic stream URL fallback."""
    out_dir = output_dir or DOWNLOADS_PATH
    out_dir.mkdir(parents=True, exist_ok=True)

    logger.info(f"Using yt-dlp for {video_id} (format {fmt})")
    url = f"https://www.youtube.com/watch?v={video_id}"
    opts = _build_download_opts(download_id, fmt, progress_callback, out_dir, cancel_checker)

    def _download(target_url: str) -> None:
        if cancel_checker and cancel_checker():
            raise yt_dlp.utils.DownloadError("Download cancelled by user")
        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.download([target_url])

    loop = asyncio.get_event_loop()
    try:
        await loop.run_in_executor(None, _download, url)
    except Exception as exc:
        logger.warning(f"Direct yt-dlp download failed for {video_id} ({exc}). Trying stream URL fallback...")
        stream_url = await get_stream_url(video_id)
        if stream_url:
            await loop.run_in_executor(None, _download, stream_url)
        else:
            raise exc

    # Locate the output file — extension depends on format + availability
    candidates = ["mp3", "m4a", "opus", "webm", "ogg"]
    for ext in candidates:
        path = out_dir / f"{download_id}.{ext}"
        if path.exists():
            logger.info(f"Download complete: {path}")
            return path

    raise FileNotFoundError(
        f"Download finished but output file not found for job {download_id}"
    )


async def _resolve_ytdlp(video_id: str) -> Optional[str]:
    # Acquire semaphore (max 5 concurrent)
    if not await acquire_semaphore("ytdlp_concurrent_limit", 5, 30):
        logger.warning(f"yt-dlp concurrency limit reached, skipping yt-dlp for {video_id}")
        return None

    try:
        url = f"https://www.youtube.com/watch?v={video_id}"
        opts = _add_cookies({
            "format": "bestaudio/best",
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
        })

        def _extract() -> Optional[str]:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=False)
                return info.get("url") if info else None

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, _extract)
    except Exception as e:
        logger.error(f"yt-dlp extract_info error for {video_id}: {e}")
        return None
    finally:
        await release_semaphore("ytdlp_concurrent_limit")

API_INSTANCES = [
    ("piped", "https://pipedapi.kavin.rocks"),
    ("piped", "https://pipedapi.adminforge.de"),
    ("piped", "https://pipedapi.in.projectsegfau.lt"),
    ("piped", "https://piped-api.drgns.space"),
    ("piped", "https://pipedapi.palvelut.me"),
    ("piped", "https://pipedapi.lunar.icu"),
    ("invidious", "https://inv.tux.pizza"),
    ("invidious", "https://invidious.nerdvpn.de"),
    ("invidious", "https://invidious.drgns.space"),
]


async def _resolve_external_api(video_id: str) -> Optional[str]:
    client = get_http_client()
    for kind, base_url in API_INSTANCES:
        try:
            if kind == "piped":
                res = await client.get(f"{base_url}/streams/{video_id}", timeout=4.0)
                if res.status_code == 200:
                    data = res.json()
                    audio_streams = data.get("audioStreams", [])
                    if audio_streams:
                        best_audio = max(audio_streams, key=lambda x: x.get("bitrate", 0))
                        url = best_audio.get("url")
                        if url:
                            logger.info(f"Successfully resolved stream for {video_id} via Piped ({base_url})")
                            return url
            elif kind == "invidious":
                res = await client.get(f"{base_url}/api/v1/videos/{video_id}", timeout=4.0)
                if res.status_code == 200:
                    data = res.json()
                    adaptive_formats = data.get("adaptiveFormats", [])
                    audio_formats = [f for f in adaptive_formats if f.get("type", "").startswith("audio/")]
                    if audio_formats:
                        best_audio = max(audio_formats, key=lambda x: int(x.get("bitrate", 0) or 0))
                        url = best_audio.get("url")
                        if url:
                            logger.info(f"Successfully resolved stream for {video_id} via Invidious ({base_url})")
                            return url
        except Exception as e:
            logger.debug(f"External API instance {base_url} failed for {video_id}: {e}")
            continue
    return None


async def get_stream_url(video_id: str, force_refresh: bool = False) -> Optional[str]:
    """Resolve the direct audio stream URL using yt-dlp with automatic Piped/Invidious API fallback."""
    cache_key = f"stream_url:{video_id}"
    if not force_refresh:
        cached = await get_cache(cache_key)
        if cached:
            logger.info(f"Stream URL cache hit for {video_id}")
            return cached
    else:
        await delete_cache(cache_key)

    start_time = time.perf_counter()
    
    # 1. Primary resolution via yt-dlp
    url = await _resolve_ytdlp(video_id)
    
    # 2. Secondary fallback via active Piped/Invidious APIs if YouTube blocked Render's IP
    if not url:
        logger.info(f"yt-dlp resolution failed for {video_id}. Attempting external API fallback...")
        url = await _resolve_external_api(video_id)

    elapsed = time.perf_counter() - start_time
    if url:
        logger.info(f"Stream resolved for {video_id} in {elapsed:.3f}s")
        # Cache for 2 hours
        await set_cache(cache_key, url, 7200)
        return url
    
    logger.error(f"Failed to resolve stream for {video_id} (took {elapsed:.3f}s)")
    return None

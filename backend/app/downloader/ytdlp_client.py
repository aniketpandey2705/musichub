import asyncio
import os
import functools
import time
from pathlib import Path
from typing import Callable, Optional

import yt_dlp
import httpx

from app.config import DOWNLOADS_PATH, settings
from app.utils.logger import logger
from app.redis_client import get_cache, set_cache, acquire_semaphore, release_semaphore, set_circuit_breaker, is_circuit_breaker_active
from app.http_client import get_http_client


cookies_file = os.environ.get("YTDLP_COOKIES_FILE")
if not cookies_file or not Path(cookies_file).exists():
    logger.warning("YTDLP_COOKIES_FILE is not set or file does not exist. Local development may work, but production will likely hit bot detection without valid cookies.")


def _add_cookies(opts: dict) -> dict:
    if cookies_file and Path(cookies_file).exists():
        opts["cookiefile"] = cookies_file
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

    def _search(target_query: str = search_query) -> list[dict]:
        with yt_dlp.YoutubeDL(opts) as ydl:
            try:
                info = ydl.extract_info(target_query, download=False)
                if not info or "entries" not in info:
                    return []
                return [e for e in info["entries"] if e is not None]
            except Exception as e:
                if "Sign in to confirm you're not a bot" in str(e) and not target_query.startswith("ivsearch:"):
                    logger.warning(f"Bot detection triggered for search. Falling back to Invidious search.")
                    return _search(f"ivsearch:{query}")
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
    """Download audio from YouTube.

    Args:
        video_id: YouTube video ID.
        download_id: Unique job ID used as the output filename stem during download.
            The caller is responsible for renaming the file to a human-readable name.
        fmt: Output format — 'mp3', 'm4a', or 'webm'.
        progress_callback: yt-dlp progress hook.
        output_dir: Directory for the file. Defaults to DOWNLOADS_PATH.

    Returns:
        Path to the downloaded file.
    """
    out_dir = output_dir or DOWNLOADS_PATH
    out_dir.mkdir(parents=True, exist_ok=True)

    # Fast path: try Cobalt first for mp3
    cobalt_path = await _download_via_cobalt(video_id, download_id, fmt, progress_callback, out_dir, cancel_checker)
    if cobalt_path:
        logger.info(f"Download complete (Cobalt): {cobalt_path}")
        return cobalt_path

    logger.info(f"Using yt-dlp fallback for {video_id} (format {fmt})")
    url = f"https://www.youtube.com/watch?v={video_id}"
    opts = _build_download_opts(download_id, fmt, progress_callback, out_dir, cancel_checker)

    def _download(target_url: str = url) -> None:
        if cancel_checker and cancel_checker():
            raise yt_dlp.utils.DownloadError("Download cancelled by user")
        with yt_dlp.YoutubeDL(opts) as ydl:
            try:
                ydl.download([target_url])
            except Exception as e:
                if "Sign in to confirm you're not a bot" in str(e) and not target_url.startswith("iv:"):
                    logger.warning(f"Bot detection triggered for download {video_id}. Falling back to Invidious.")
                    _download(f"iv:{video_id}")
                else:
                    raise e

    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _download)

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

async def _download_via_cobalt(
    video_id: str,
    download_id: str,
    fmt: str,
    progress_callback: Callable[[dict], None],
    out_dir: Path,
    cancel_checker: Optional[Callable[[], bool]] = None,
) -> Optional[Path]:
    if fmt != "mp3":
        return None
        
    url = f"{settings.COBALT_URL}/"
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    payload = {
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "downloadMode": "audio",
        "audioFormat": "mp3"
    }
    try:
        client = get_http_client()
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()
        tunnel_url = data.get("url")
        if not tunnel_url:
            return None
            
        output_path = out_dir / f"{download_id}.mp3"
        
        async with client.stream("GET", tunnel_url) as stream_resp:
            stream_resp.raise_for_status()
            total_bytes = int(stream_resp.headers.get("Estimated-Content-Length") or stream_resp.headers.get("Content-Length") or 0)
            downloaded_bytes = 0
            start_time = time.perf_counter()
            last_report = 0
            
            with open(output_path, "wb") as f:
                async for chunk in stream_resp.aiter_bytes(chunk_size=32768):
                    if cancel_checker and cancel_checker():
                        output_path.unlink(missing_ok=True)
                        raise yt_dlp.utils.DownloadError("Download cancelled by user")
                        
                    f.write(chunk)
                    downloaded_bytes += len(chunk)
                    
                    elapsed = time.perf_counter() - start_time
                    # throttle progress reporting to ~10Hz
                    if elapsed - last_report > 0.1:
                        last_report = elapsed
                        speed = downloaded_bytes / elapsed if elapsed > 0 else 0
                        eta = (total_bytes - downloaded_bytes) / speed if speed > 0 and total_bytes > 0 else 0
                        
                        progress_callback({
                            "status": "downloading",
                            "total_bytes": total_bytes,
                            "downloaded_bytes": downloaded_bytes,
                            "speed": speed,
                            "eta": eta
                        })
            
            if downloaded_bytes < 1024:
                output_path.unlink(missing_ok=True)
                raise Exception("Cobalt returned an empty or invalid stream (0 bytes)")
                    
        progress_callback({"status": "finished"})
        return output_path
    except Exception as e:
        logger.warning(f"Cobalt download failed for {video_id}: {e}")
        return None

async def _resolve_cobalt(video_id: str) -> Optional[str]:
    url = f"{settings.COBALT_URL}/"
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    payload = {
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "downloadMode": "audio"
    }
    try:
        client = get_http_client()
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") in ("stream", "tunnel", "redirect"):
            return data.get("url")
    except Exception as e:
        logger.debug(f"Cobalt resolution failed for {video_id}: {e}")
    return None

async def _resolve_ytdlp(video_id: str) -> Optional[str]:
    # Check circuit breaker
    if await is_circuit_breaker_active("ytdlp_bot_detection"):
        logger.warning(f"yt-dlp circuit breaker active, skipping yt-dlp for {video_id}")
        return None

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

        def _extract(target_url: str = url) -> Optional[str]:
            with yt_dlp.YoutubeDL(opts) as ydl:
                try:
                    info = ydl.extract_info(target_url, download=False)
                    return info.get("url") if info else None
                except Exception as e:
                    if "Sign in to confirm you're not a bot" in str(e) and not target_url.startswith("iv:"):
                        logger.warning(f"Bot detection triggered for stream extraction {video_id}. Falling back to Invidious.")
                        return _extract(f"iv:{video_id}")
                    logger.error(f"yt-dlp extract_info error: {e}")
                    raise e

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, _extract)
    except Exception as e:
        if "Sign in to confirm you're not a bot" in str(e):
             await set_circuit_breaker("ytdlp_bot_detection", True, 3600)
        return None
    finally:
        await release_semaphore("ytdlp_concurrent_limit")

async def get_stream_url(video_id: str) -> Optional[str]:
    """Resolve the direct audio stream URL without downloading using yt-dlp."""
    cache_key = f"stream_url:{video_id}"
    cached = await get_cache(cache_key)
    if cached:
        logger.info(f"Stream URL cache hit for {video_id}")
        return cached

    start_time = time.perf_counter()
    
    # We only use yt-dlp because Cobalt's tunnel does not support HTTP Range requests,
    # which breaks seeking and playback in HTML5 audio players.
    url = await _resolve_ytdlp(video_id)
    
    elapsed = time.perf_counter() - start_time
    if url:
        logger.info(f"Stream resolved for {video_id} by ytdlp in {elapsed:.3f}s")
        # Cache for 2 hours
        await set_cache(cache_key, url, 7200)
        return url
    
    logger.error(f"Failed to resolve stream for {video_id} (took {elapsed:.3f}s)")
    return None

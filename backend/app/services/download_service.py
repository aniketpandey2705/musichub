import asyncio
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Dict, Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings, DOWNLOADS_PATH
from app.downloader.progress_tracker import DownloadProgress, get_progress, set_progress
from app.downloader.ytdlp_client import download_audio
from app.models.models import UserTrackInteraction, Track
from app.schemas.download import DownloadRequest, DownloadStatus
from app.utils.error_messages import friendly_media_error
from app.utils.file_utils import resolve_unique_path, safe_filename
from app.utils.logger import logger
from app.services.track_service import upsert_track, upsert_user_track_interaction

# We use video_id as the queue key. To handle multi-user downloads of the same video
# seamlessly, we map queue entries to tuples of (user_id, video_id, request_data)
_download_queue: asyncio.Queue[tuple[Any, str, dict]] = asyncio.Queue()
_cancel_tokens: dict[tuple[Any, str], bool] = {}
_worker_started: bool = False

def _format_speed(speed: float) -> str:
    if speed < 1024:
        return f"{speed:.0f} B/s"
    if speed < 1024 * 1024:
        return f"{speed / 1024:.1f} KB/s"
    return f"{speed / (1024 * 1024):.1f} MB/s"

async def start_worker() -> None:
    global _worker_started
    if not _worker_started:
        _worker_started = True
        for _ in range(settings.MAX_CONCURRENT_DOWNLOADS):
            asyncio.create_task(_download_worker())
        logger.info(f"Started {settings.MAX_CONCURRENT_DOWNLOADS} download worker(s)")

async def reconcile_stale_downloads() -> None:
    # No more stale download status in the DB since it's an upsert on completion
    pass

async def _download_worker() -> None:
    while True:
        user_id, video_id, req_data = await _download_queue.get()
        try:
            await _process_download(user_id, video_id, req_data)
        except Exception as exc:
            logger.error(f"Worker unhandled error [{video_id}]: {exc}")
        finally:
            _download_queue.task_done()

async def _process_download(user_id: Any, video_id: str, req_data: dict) -> None:
    from app.database import AsyncSessionLocal

    cancel_key = (user_id, video_id)
    if _cancel_tokens.get(cancel_key):
        return

    progress = get_progress(video_id) or DownloadProgress(download_id=video_id)
    progress.status = "downloading"
    set_progress(video_id, progress)

    def _hook(d: dict) -> None:
        if _cancel_tokens.get(cancel_key):
            raise Exception("Download cancelled by user")

        if d["status"] == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            downloaded = d.get("downloaded_bytes") or 0

            if total > 0:
                progress.progress = round((downloaded / total) * 100, 1)

            raw_speed = d.get("speed")
            if raw_speed:
                progress.speed = _format_speed(raw_speed)

            raw_eta = d.get("eta")
            if raw_eta is not None:
                progress.eta = int(raw_eta)

            if total:
                progress.file_size = int(total)

            set_progress(video_id, progress)

        elif d["status"] == "finished":
            progress.progress = 99.0
            progress.status = "converting"
            set_progress(video_id, progress)

    import uuid
    job_id = f"{video_id}_{uuid.uuid4().hex[:8]}"

    try:
        file_path = await download_audio(
            video_id=video_id,
            download_id=job_id,
            fmt=req_data.get("format", "mp3"),
            progress_callback=_hook,
            cancel_checker=lambda: bool(_cancel_tokens.get(cancel_key)),
        )

        safe_title = safe_filename(req_data.get("title", video_id))
        desired_path = file_path.parent / f"{safe_title}{file_path.suffix}"
        desired_path = resolve_unique_path(desired_path)
        if desired_path != file_path:
            try:
                file_path.rename(desired_path)
                file_path = desired_path
            except OSError as rename_err:
                logger.warning(f"Could not rename download file: {rename_err}")

        size = file_path.stat().st_size
        progress.status = "done"
        progress.progress = 100.0
        progress.file_path = str(file_path)
        progress.file_size = size
        set_progress(video_id, progress)

        async with AsyncSessionLocal() as db:
            await upsert_user_track_interaction(
                db=db,
                user_id=user_id,
                track_id=video_id,
                is_downloaded=True
            )
            await db.commit()
            
        logger.info(f"Download done: {req_data.get('title')} [{video_id}]")

    except Exception as exc:
        err_msg = str(exc)
        status = "cancelled" if "cancelled" in err_msg.lower() else "error"
        progress.status = status
        progress.error_message = friendly_media_error(exc)
        set_progress(video_id, progress)
        logger.error(f"Download error [{video_id}]: {err_msg}")

async def enqueue_download(request: DownloadRequest, db: AsyncSession, user_id: Any) -> str:
    await upsert_track(db, request)
    await db.commit()
    
    # We use video_id as the download_id in the new schema
    prog = DownloadProgress(download_id=request.video_id)
    prog.status = "pending"
    set_progress(request.video_id, prog)
    
    await _download_queue.put((user_id, request.video_id, request.model_dump()))
    logger.info(f"Enqueued download: {request.title} as {request.format}")
    return request.video_id

async def get_download_status(download_id: str, db: AsyncSession, user_id: Any) -> Optional[DownloadStatus]:
    # Check interaction first to see if it's completely done
    result = await db.execute(
        select(UserTrackInteraction, Track)
        .join(Track, UserTrackInteraction.track_id == Track.id)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.track_id == download_id)
    )
    row = result.first()
    
    prog = get_progress(download_id)
    
    # If not found in DB and not in progress, it doesn't exist
    if not row and not prog:
        return None
        
    track = row[1] if row else None
    inter = row[0] if row else None
    
    if inter and inter.is_downloaded:
        return DownloadStatus(
            id=download_id,
            video_id=download_id,
            title=track.title if track else "",
            channel=track.channel if track else "",
            thumbnail_url=track.thumbnail_url if track else "",
            duration=track.duration if track else 0,
            format="mp3",
            status="done",
            progress=100.0,
            speed=None,
            eta=None,
            file_size=0, # We'd need to stat the file to know exactly
            error_message=None,
            created_at=inter.created_at,
            completed_at=inter.updated_at,
        )
        
    # Otherwise return live progress
    if prog:
        return DownloadStatus(
            id=download_id,
            video_id=download_id,
            title=track.title if track else "",
            channel=track.channel if track else "",
            thumbnail_url=track.thumbnail_url if track else "",
            duration=track.duration if track else 0,
            format="mp3",
            status=prog.status,
            progress=prog.progress,
            speed=prog.speed,
            eta=prog.eta,
            file_size=prog.file_size,
            error_message=prog.error_message,
            created_at=inter.created_at if inter else datetime.utcnow(),
            completed_at=None,
        )
        
    return None

async def cancel_download(download_id: str, db: AsyncSession, user_id: Any) -> bool:
    _cancel_tokens[(user_id, download_id)] = True
    prog = get_progress(download_id)
    if prog and prog.status in ("pending", "downloading"):
        prog.status = "cancelled"
        prog.error_message = "Cancelled by user."
        set_progress(download_id, prog)
        return True
    return False

async def get_file_path(download_id: str, db: AsyncSession, user_id: Any) -> Optional[Path]:
    result = await db.execute(
        select(UserTrackInteraction, Track)
        .outerjoin(Track, UserTrackInteraction.track_id == Track.id)
        .where(UserTrackInteraction.user_id == user_id, UserTrackInteraction.track_id == download_id)
    )
    row = result.first()
    if not row:
        return None
    inter, track = row[0], row[1]
    
    if not inter or not inter.is_downloaded:
        return None
        
    # Check if we can find it via in-memory progress tracker
    prog = get_progress(download_id)
    if prog and prog.file_path:
        p = Path(prog.file_path)
        if p.exists():
            return p
            
    # Fallback scan: look for files containing the video_id or safe track title
    for ext in ("mp3", "m4a", "webm", "opus", "ogg"):
        # Match by video_id
        for candidate in DOWNLOADS_PATH.glob(f"*{download_id}*.{ext}"):
            if candidate.exists() and candidate.is_file():
                return candidate
        # Match by track title
        if track and track.title:
            safe_title = safe_filename(track.title)
            for candidate in DOWNLOADS_PATH.glob(f"*{safe_title}*.{ext}"):
                if candidate.exists() and candidate.is_file():
                    return candidate

    return None

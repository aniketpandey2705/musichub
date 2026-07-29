import asyncio
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.downloader.progress_tracker import DownloadProgress, get_progress, set_progress
from app.downloader.ytdlp_client import download_audio
from app.models.models import Download
from app.schemas.download import DownloadRequest, DownloadStatus
from app.utils.error_messages import friendly_media_error
from app.utils.file_utils import resolve_unique_path, safe_filename
from app.utils.logger import logger

_download_queue: asyncio.Queue[str] = asyncio.Queue()
_cancel_tokens: dict[str, bool] = {}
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
        logger.info(
            f"Started {settings.MAX_CONCURRENT_DOWNLOADS} download worker(s)"
        )


async def reconcile_stale_downloads() -> None:
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Download).where(
                Download.status.in_(("pending", "downloading", "converting"))
            )
        )
        stale_downloads = result.scalars().all()
        for download in stale_downloads:
            download.status = "error"
            download.error_message = (
                "This download was interrupted when the backend restarted. "
                "Start it again to continue."
            )
        if stale_downloads:
            await db.commit()
            logger.info(f"Reconciled {len(stale_downloads)} stale download(s)")


async def _download_worker() -> None:
    while True:
        download_id = await _download_queue.get()
        try:
            await _process_download(download_id)
        except Exception as exc:
            logger.error(f"Worker unhandled error [{download_id}]: {exc}")
        finally:
            _download_queue.task_done()


async def _process_download(download_id: str) -> None:
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Download).where(Download.id == download_id)
        )
        download = result.scalar_one_or_none()
        if not download:
            logger.error(f"Download record not found: {download_id}")
            return

        if _cancel_tokens.get(download_id):
            download.status = "cancelled"
            await db.commit()
            return

        download.status = "downloading"
        await db.commit()

        progress = get_progress(download_id) or DownloadProgress(
            download_id=download_id
        )
        progress.status = "downloading"
        set_progress(download_id, progress)

        def _hook(d: dict) -> None:
            if _cancel_tokens.get(download_id):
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

                set_progress(download_id, progress)

            elif d["status"] == "finished":
                progress.progress = 99.0  # converting/embedding step pending
                progress.status = "converting"
                set_progress(download_id, progress)

        try:
            file_path = await download_audio(
                video_id=download.video_id,
                download_id=download_id,
                fmt=download.format,
                progress_callback=_hook,
                cancel_checker=lambda: bool(_cancel_tokens.get(download_id)),
            )

            # ── Rename to song title ──────────────────────────────────────────
            # The download used the UUID as the filename stem for reliable
            # tracking. Now rename it to the human-readable song title.
            safe_title = safe_filename(download.title)
            desired_path = file_path.parent / f"{safe_title}{file_path.suffix}"
            desired_path = resolve_unique_path(desired_path)
            if desired_path != file_path:
                try:
                    file_path.rename(desired_path)
                    file_path = desired_path
                    logger.info(f"Renamed download to: {file_path.name}")
                except OSError as rename_err:
                    logger.warning(
                        f"Could not rename download file: {rename_err}"
                    )
            # ─────────────────────────────────────────────────────────────────

            size = file_path.stat().st_size
            progress.status = "done"
            progress.progress = 100.0
            progress.file_path = str(file_path)
            progress.file_size = size
            set_progress(download_id, progress)

            download.status = "done"
            download.progress = 100.0
            download.file_path = str(file_path)
            download.file_size = size
            download.completed_at = datetime.now(timezone.utc)
            await db.commit()
            logger.info(f"Download done: {download.title} [{download_id}]")

        except Exception as exc:
            err_msg = str(exc)
            if "cancelled" in err_msg.lower():
                download.status = "cancelled"
            else:
                download.status = "error"
                download.error_message = friendly_media_error(exc)
                logger.error(f"Download error [{download_id}]: {err_msg}")

            progress.status = download.status
            progress.error_message = friendly_media_error(exc)
            set_progress(download_id, progress)
            await db.commit()


async def enqueue_download(
    request: DownloadRequest, db: AsyncSession, user_id: int
) -> str:
    download_id = str(uuid.uuid4())
    download = Download(
        id=download_id,
        user_id=user_id,
        video_id=request.video_id,
        title=request.title,
        channel=request.channel,
        thumbnail_url=request.thumbnail_url,
        duration=request.duration,
        format=request.format,
        quality="best",
        status="pending",
        progress=0.0,
    )
    db.add(download)
    await db.commit()

    prog = DownloadProgress(download_id=download_id)
    set_progress(download_id, prog)
    await _download_queue.put(download_id)
    logger.info(f"Enqueued download: {request.title} as {request.format}")
    return download_id


async def get_download_status(
    download_id: str, db: AsyncSession, user_id: int
) -> Optional[DownloadStatus]:
    result = await db.execute(
        select(Download).where(Download.id == download_id, Download.user_id == user_id)
    )
    download = result.scalar_one_or_none()
    if not download:
        return None

    prog = get_progress(download_id)

    return DownloadStatus(
        id=download.id,
        video_id=download.video_id,
        title=download.title,
        channel=download.channel,
        thumbnail_url=download.thumbnail_url,
        duration=download.duration,
        format=download.format,
        status=prog.status if prog else download.status,
        progress=prog.progress if prog else download.progress,
        speed=prog.speed if prog else download.speed,
        eta=prog.eta if prog else download.eta,
        file_size=(
            (prog.file_size if prog else None) or download.file_size
        ),
        error_message=(
            (prog.error_message if prog else None) or download.error_message
        ),
        created_at=download.created_at,
        completed_at=download.completed_at,
    )


async def cancel_download(
    download_id: str, db: AsyncSession, user_id: int
) -> bool:
    _cancel_tokens[download_id] = True
    result = await db.execute(
        select(Download).where(Download.id == download_id, Download.user_id == user_id)
    )
    download = result.scalar_one_or_none()
    if download and download.status in ("pending", "downloading"):
        download.status = "cancelled"
        download.error_message = "Cancelled by user."
        await db.commit()
        return True
    return False


async def get_file_path(
    download_id: str, db: AsyncSession, user_id: int
) -> Optional[Path]:
    result = await db.execute(
        select(Download).where(Download.id == download_id, Download.user_id == user_id)
    )
    download = result.scalar_one_or_none()
    if not download or download.status != "done" or not download.file_path:
        return None
    p = Path(download.file_path)
    return p if p.exists() else None

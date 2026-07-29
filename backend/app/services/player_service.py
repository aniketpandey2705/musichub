import asyncio
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.downloader.progress_tracker import DownloadProgress, get_progress, set_progress
from app.downloader.ytdlp_client import download_audio
from app.models.models import PlayerSession
from app.schemas.player import PlayRequest, PlayStatus
from app.utils.error_messages import friendly_media_error
from app.utils.logger import logger

SESSIONS_BASE = Path("./downloads/sessions")

_play_queue: asyncio.Queue[str] = asyncio.Queue()
_cancel_tokens: dict[str, bool] = {}
_play_worker_started: bool = False


def _format_speed(speed: float) -> str:
    if speed < 1024:
        return f"{speed:.0f} B/s"
    if speed < 1024 * 1024:
        return f"{speed / 1024:.1f} KB/s"
    return f"{speed / (1024 * 1024):.1f} MB/s"


async def start_play_worker() -> None:
    """Start the background play worker (idempotent)."""
    global _play_worker_started
    if not _play_worker_started:
        _play_worker_started = True
        asyncio.create_task(_play_worker())
        logger.info("Player worker started")


async def reconcile_stale_play_sessions() -> None:
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(PlayerSession).where(
                PlayerSession.status.in_(("pending", "downloading", "converting"))
            )
        )
        stale_sessions = result.scalars().all()
        for session in stale_sessions:
            session.status = "error"
            session.error_message = (
                "Playback preparation was interrupted when the backend restarted. "
                "Start the track again to retry."
            )
        if stale_sessions:
            await db.commit()
            logger.info(f"Reconciled {len(stale_sessions)} stale playback session(s)")


async def _play_worker() -> None:
    while True:
        play_id = await _play_queue.get()
        try:
            await _process_play(play_id)
        except Exception as exc:
            logger.error(f"Player worker unhandled error [{play_id}]: {exc}")
        finally:
            _play_queue.task_done()


async def _process_play(play_id: str) -> None:
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(PlayerSession).where(PlayerSession.id == play_id)
        )
        session = result.scalar_one_or_none()
        if not session:
            logger.error(f"PlayerSession not found: {play_id}")
            return

        if _cancel_tokens.get(play_id):
            session.status = "cancelled"
            await db.commit()
            return

        session.status = "downloading"
        await db.commit()

        prog_key = f"play_{play_id}"
        progress = get_progress(prog_key) or DownloadProgress(download_id=prog_key)
        progress.status = "downloading"
        set_progress(prog_key, progress)

        # Session-specific output directory: downloads/sessions/YYYY-MM-DD/
        session_dir = SESSIONS_BASE / session.session_date
        session_dir.mkdir(parents=True, exist_ok=True)

        def _hook(d: dict) -> None:
            if _cancel_tokens.get(play_id):
                raise Exception("Cancelled")

            if d["status"] == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded = d.get("downloaded_bytes") or 0
                if total > 0:
                    progress.progress = round((downloaded / total) * 100, 1)
                set_progress(prog_key, progress)

            elif d["status"] == "finished":
                progress.progress = 99.0
                progress.status = "converting"
                set_progress(prog_key, progress)

        try:
            # Use 'webm' format — no FFmpeg required, fast, browser-native
            file_path = await download_audio(
                video_id=session.video_id,
                download_id=play_id,
                fmt="webm",
                progress_callback=_hook,
                output_dir=session_dir,
                cancel_checker=lambda: bool(_cancel_tokens.get(play_id)),
            )

            size = file_path.stat().st_size
            progress.status = "ready"
            progress.progress = 100.0
            progress.file_path = str(file_path)
            progress.file_size = size
            set_progress(prog_key, progress)

            session.status = "ready"
            session.file_path = str(file_path)
            session.file_size = size
            await db.commit()
            logger.info(f"Player ready: {session.title} [{play_id}]")

        except Exception as exc:
            err = str(exc)
            is_cancel = "cancel" in err.lower()
            session.status = "cancelled" if is_cancel else "error"
            if not is_cancel:
                session.error_message = friendly_media_error(exc)
                logger.error(f"Player download error [{play_id}]: {err}")

            progress.status = session.status
            progress.error_message = friendly_media_error(exc)
            set_progress(prog_key, progress)
            await db.commit()


async def enqueue_play(
    request: PlayRequest, db: AsyncSession
) -> str:
    """Create a PlayerSession record and enqueue it for download."""
    play_id = str(uuid.uuid4())
    today = date.today().isoformat()

    session = PlayerSession(
        id=play_id,
        video_id=request.video_id,
        title=request.title,
        channel=request.channel,
        thumbnail_url=request.thumbnail_url,
        duration=request.duration,
        session_date=today,
        status="pending",
        progress=0.0,
    )
    db.add(session)
    await db.commit()

    prog = DownloadProgress(download_id=f"play_{play_id}")
    set_progress(f"play_{play_id}", prog)

    await _play_queue.put(play_id)
    logger.info(f"Enqueued play: {request.title} [{play_id}]")
    return play_id


async def get_play_status(
    play_id: str, db: AsyncSession
) -> Optional[PlayStatus]:
    result = await db.execute(
        select(PlayerSession).where(PlayerSession.id == play_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        return None

    prog = get_progress(f"play_{play_id}")

    return PlayStatus(
        id=session.id,
        video_id=session.video_id,
        title=session.title,
        channel=session.channel,
        thumbnail_url=session.thumbnail_url,
        duration=session.duration,
        session_date=session.session_date,
        status=prog.status if prog else session.status,
        progress=prog.progress if prog else session.progress,
        error_message=(
            (prog.error_message if prog else None) or session.error_message
        ),
        created_at=session.created_at,
    )


async def get_play_file(
    play_id: str, db: AsyncSession
) -> Optional[Path]:
    result = await db.execute(
        select(PlayerSession).where(PlayerSession.id == play_id)
    )
    session = result.scalar_one_or_none()
    if not session or session.status != "ready" or not session.file_path:
        return None
    p = Path(session.file_path)
    return p if p.exists() else None

import asyncio
import shutil
from datetime import date
from pathlib import Path
from sqlalchemy import delete

from app.utils.logger import logger

# Sessions live in downloads/sessions/{YYYY-MM-DD}/
SESSIONS_PATH = Path("./downloads/sessions")


async def cleanup_old_sessions() -> int:
    """Delete session directories older than 1 day.
    
    Returns:
        Number of session directories deleted.
    """
    if not SESSIONS_PATH.exists():
        return 0

    today = date.today()
    deleted = 0

    for session_dir in SESSIONS_PATH.iterdir():
        if not session_dir.is_dir():
            continue
        try:
            dir_date = date.fromisoformat(session_dir.name)
            age_days = (today - dir_date).days
            if age_days >= 1:
                shutil.rmtree(session_dir, ignore_errors=True)
                logger.info(
                    f"Cleaned session directory: {session_dir.name} "
                    f"(age: {age_days}d)"
                )
                deleted += 1
        except ValueError:
            # Directory name isn't a date — skip
            logger.debug(f"Skipping non-date session dir: {session_dir.name}")
        except OSError as e:
            logger.warning(f"Failed to delete session dir {session_dir}: {e}")

    # Also purge DB records for deleted sessions
    if deleted > 0:
        await _purge_db_records(today)

    return deleted


async def _purge_db_records(today: date) -> None:
    """Remove PlayerSession records whose session_date is before today."""
    try:
        from app.database import AsyncSessionLocal
        from app.models.models import PlayerSession

        cutoff = today.isoformat()
        async with AsyncSessionLocal() as db:
            await db.execute(
                delete(PlayerSession).where(PlayerSession.session_date < cutoff)
            )
            await db.commit()
    except Exception as exc:
        logger.warning(f"DB cleanup error: {exc}")


async def schedule_cleanup() -> None:
    """Background task: run cleanup on startup and every hour thereafter."""
    while True:
        try:
            n = await cleanup_old_sessions()
            if n:
                logger.info(f"Session cleanup complete: removed {n} session(s)")
        except Exception as exc:
            logger.error(f"Session cleanup task error: {exc}")
        await asyncio.sleep(3600)  # 1 hour

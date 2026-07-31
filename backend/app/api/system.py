from fastapi import APIRouter
import yt_dlp
from app.utils.logger import logger
from app.downloader.ytdlp_client import _build_search_opts, _add_cookies
from app.services.search_service import _get_quota_state, YOUTUBE_SEARCH_COST
from app.config import settings

router = APIRouter(prefix="/system", tags=["system"])

@router.get("/quota")
async def get_quota_status():
    quota = await _get_quota_state()
    return {
        "configured": bool(settings.YOUTUBE_API_KEY),
        "used": quota["used"],
        "limit": 10000,
        "cost_per_search": YOUTUBE_SEARCH_COST,
        "fallback_active": quota["fallback_active"],
        "date": quota["key"].split(":")[1] if ":" in quota["key"] else "unknown"
    }

@router.get("/ytdlp-health")
def check_ytdlp_health():
    """Lightweight check using a stable public video to see if bot detection is triggered."""
    # Using 'dQw4w9WgXcQ' (Rick Astley - Never Gonna Give You Up) as a stable video
    url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    opts = _add_cookies({
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "skip_download": True,
    })
    
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.extract_info(url, download=False)
        return {"status": "ok", "bot_detection": False}
    except Exception as e:
        error_msg = str(e)
        if "Sign in to confirm you're not a bot" in error_msg:
            logger.critical("YOUTUBE COOKIES STALE: Bot detection triggered!")
            return {"status": "error", "bot_detection": True, "reason": "cookies_stale"}
        
        logger.error(f"yt-dlp health check failed with unknown error: {error_msg}")
        return {"status": "error", "bot_detection": False, "reason": error_msg}

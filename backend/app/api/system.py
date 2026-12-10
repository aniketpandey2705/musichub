from fastapi import APIRouter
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
        "date": quota["key"].split(":")[1] if ":" in quota["key"] else "unknown",
    }

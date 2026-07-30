from fastapi import APIRouter
from app.services.search_service import quota_state, _check_quota_reset, YOUTUBE_SEARCH_COST
from app.config import settings

router = APIRouter(prefix="/system", tags=["system"])

@router.get("/quota")
def get_quota_status():
    _check_quota_reset()
    return {
        "configured": bool(settings.YOUTUBE_API_KEY),
        "used": quota_state["used"],
        "limit": 10000,
        "cost_per_search": YOUTUBE_SEARCH_COST,
        "fallback_active": quota_state["fallback_active"],
        "date": quota_state["date"].isoformat()
    }

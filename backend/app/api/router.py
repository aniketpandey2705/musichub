from fastapi import APIRouter

from app.api import download, history, player, search

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(search.router)
api_router.include_router(download.router)
api_router.include_router(history.router)
api_router.include_router(player.router)

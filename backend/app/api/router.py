from fastapi import APIRouter

from app.api import download, history, player, search, playlists, auth, favorites, system, proxy

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(search.router)
api_router.include_router(download.router)
api_router.include_router(history.router)
api_router.include_router(player.router)
api_router.include_router(playlists.router)
api_router.include_router(favorites.router)
api_router.include_router(system.router)
api_router.include_router(proxy.router)

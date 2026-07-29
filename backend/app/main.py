from contextlib import asynccontextmanager
from typing import AsyncGenerator
import asyncio

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import settings
from app.database import init_db
from app.services.cleanup_service import schedule_cleanup
from app.services.download_service import reconcile_stale_downloads, start_worker
from app.services.player_service import reconcile_stale_play_sessions, start_play_worker
from app.utils.logger import logger


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    logger.info("Starting MusicHub API...")
    await init_db()
    await reconcile_stale_downloads()
    await reconcile_stale_play_sessions()
    await start_worker()
    await start_play_worker()
    # Cleanup old sessions on startup, then every hour
    asyncio.create_task(schedule_cleanup())
    logger.info("Ready.")
    yield
    logger.info("Shutting down MusicHub API.")


app = FastAPI(
    title="MusicHub API",
    description="YouTube music search and downloader — REST API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/health", tags=["health"])
async def health() -> dict:
    return {"status": "ok", "service": "musichub-api", "version": "1.0.0"}

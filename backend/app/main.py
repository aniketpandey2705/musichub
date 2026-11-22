from contextlib import asynccontextmanager
from typing import AsyncGenerator
import asyncio

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.router import api_router
from app.api.contract import (
    APIError,
    api_error_handler,
    http_error_handler,
    validation_error_handler,
    unhandled_error_handler,
)
from app.config import settings
from app.database import init_db, engine
from sqlalchemy import text
from app.services.cleanup_service import schedule_cleanup
from app.services.download_service import reconcile_stale_downloads, start_worker
from app.services.ytmusic import verify_ytmusic_startup
from app.utils.logger import logger
from app.redis_client import init_redis, close_redis
from app.http_client import init_http_client, close_http_client


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    logger.info("Starting MusicHub API...")
    init_http_client()
    await init_redis()
    await init_db()
    
    # DB Health check
    try:
        async with engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("Database connection established successfully.")
    except Exception as e:
        logger.warning(f"Database connection unavailable at startup (will reconnect on request): {e}")

    # Perform YTMusic client startup check
    try:
        await asyncio.to_thread(verify_ytmusic_startup)
    except Exception as e:
        logger.warning(f"YTMusic startup check skipped due to network: {e}")

    await reconcile_stale_downloads()
    await start_worker()

    # Cleanup old sessions on startup, then every hour
    asyncio.create_task(schedule_cleanup())
    logger.info("Ready.")
    yield
    logger.info("Shutting down MusicHub API.")
    await close_redis()
    await close_http_client()


app = FastAPI(
    title="MusicHub API",
    description="YouTube music search and downloader — REST API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Standardize error responses to project API contract
app.add_exception_handler(APIError, api_error_handler)
app.add_exception_handler(StarletteHTTPException, http_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(Exception, unhandled_error_handler)

# CORS configuration: Allow configured origins and local development hosts
cors_origins = list(settings.CORS_ORIGINS) if settings.CORS_ORIGINS else ["http://localhost:5173", "http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.api_route("/health", methods=["GET", "HEAD", "POST"], tags=["health"])
async def health() -> dict:
    return {"status": "ok", "service": "musichub-api", "version": "1.0.0"}

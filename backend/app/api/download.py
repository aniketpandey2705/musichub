import asyncio
import json
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.download import DownloadRequest, DownloadStatus
from app.services.download_service import (
    cancel_download,
    enqueue_download,
    get_download_status,
    get_file_path,
)
from app.api.deps import get_current_user
from app.models.models import User
from app.utils.rate_limit import rate_limit

router = APIRouter(prefix="/download", tags=["download"])


@router.post("", response_model=DownloadStatus, dependencies=[Depends(rate_limit("download_start", limit=30, window_seconds=60))])
async def start_download(
    request: DownloadRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DownloadStatus:
    download_id = await enqueue_download(request, db, user.id)
    status = await get_download_status(download_id, db, user.id)
    if not status:
        raise HTTPException(status_code=500, detail="Failed to create download")
    return status


@router.get("/{download_id}/status", response_model=DownloadStatus)
async def poll_status(
    download_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DownloadStatus:
    status = await get_download_status(download_id, db, user.id)
    if not status:
        raise HTTPException(status_code=404, detail="Download not found")
    return status


@router.get("/{download_id}/stream")
async def stream_progress(
    download_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    """Server-Sent Events stream for real-time download progress."""

    async def _generator() -> AsyncGenerator[str, None]:
        while True:
            status = await get_download_status(download_id, db, user.id)
            if not status:
                yield f"data: {json.dumps({'error': 'not_found'})}\n\n"
                break
            yield f"data: {status.model_dump_json()}\n\n"
            if status.status in ("done", "error", "cancelled"):
                break
            await asyncio.sleep(0.5)

    return StreamingResponse(
        _generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.delete("/{download_id}")
async def cancel(
    download_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    cancelled = await cancel_download(download_id, db, user.id)
    if not cancelled:
        raise HTTPException(
            status_code=404,
            detail="Download not found or already completed",
        )
    return {"message": "Download cancelled"}


@router.get("/{download_id}/file")
async def get_file(
    download_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    file_path = await get_file_path(download_id, db, user.id)
    if not file_path:
        raise HTTPException(status_code=404, detail="File not found or download incomplete")
    media_type = (
        "audio/mpeg" if str(file_path).endswith(".mp3") else "audio/mp4"
    )
    return FileResponse(
        path=str(file_path),
        filename=file_path.name,
        media_type=media_type,
    )

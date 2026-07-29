from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class DownloadRequest(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int
    format: str = "mp3"  # mp3 or m4a


class DownloadStatus(BaseModel):
    id: str
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int
    format: str
    status: str
    progress: float
    speed: Optional[str] = None
    eta: Optional[int] = None
    file_size: Optional[int] = None
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DownloadHistoryItem(BaseModel):
    id: str
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int
    format: str
    file_size: Optional[int] = None
    status: str
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

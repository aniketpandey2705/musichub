from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class PlayRequest(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int  # seconds
    context: Optional[str] = "app"
    tz_offset_min: Optional[int] = None


class PlayProgressUpdate(BaseModel):
    listened_seconds: int
    completed: bool = False
    skipped: bool = False


class PlayStatus(BaseModel):
    id: str
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int
    session_date: str
    status: str  # pending | downloading | converting | ready | error
    progress: float
    error_message: Optional[str] = None
    play_event_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class HighlightCreate(BaseModel):
    timestamp: int

class HighlightResponse(BaseModel):
    timestamp: int
    count: int
    is_liked_by_me: bool = False

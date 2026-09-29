from pydantic import BaseModel, computed_field
from typing import Optional
from datetime import datetime


class PlayRequest(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int  # seconds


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
    created_at: datetime

    model_config = {"from_attributes": True}


class HighlightCreate(BaseModel):
    timestamp: int

class HighlightResponse(BaseModel):
    timestamp: int
    count: int
    is_liked_by_me: bool = False

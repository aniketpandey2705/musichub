from pydantic import BaseModel
from typing import Optional


class TrackPalette(BaseModel):
    """2–4 desaturated accent hex colours extracted from the track artwork."""
    primary: str = "#6b7fa3"
    secondary: str = "#a3756b"
    tertiary: Optional[str] = None
    quaternary: Optional[str] = None


class SearchResult(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int  # seconds
    view_count: Optional[int] = None
    published_date: Optional[str] = None
    url: str
    palette: Optional[TrackPalette] = None


class SearchResponse(BaseModel):
    results: list[SearchResult]
    query: str
    total: int

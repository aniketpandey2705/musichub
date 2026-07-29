from pydantic import BaseModel
from typing import Optional


class SearchResult(BaseModel):
    video_id: str
    title: str
    channel: str
    thumbnail_url: str
    duration: int  # seconds
    view_count: Optional[int] = None
    published_date: Optional[str] = None
    url: str


class SearchResponse(BaseModel):
    results: list[SearchResult]
    query: str
    total: int

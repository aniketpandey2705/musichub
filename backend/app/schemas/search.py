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


class ArtistSearchResult(BaseModel):
    browse_id: str
    name: str
    subscribers: Optional[str] = None
    rank: Optional[str] = None
    trend: Optional[str] = None
    thumbnail_url: str = ""


class AlbumSearchResult(BaseModel):
    browse_id: str
    title: str
    artist: str
    year: Optional[str] = None
    type: str = "Album"
    thumbnail_url: str = ""


class MusicSearchResponse(BaseModel):
    query: str
    songs: list[SearchResult] = []
    artists: list[ArtistSearchResult] = []
    albums: list[AlbumSearchResult] = []


class ArtistDetailResponse(BaseModel):
    channel_id: str
    name: str
    description: Optional[str] = None
    subscribers: Optional[str] = None
    views: Optional[str] = None
    thumbnail_url: str = ""
    songs: list[SearchResult] = []
    albums: list[AlbumSearchResult] = []
    singles: list[AlbumSearchResult] = []


class AlbumDetailResponse(BaseModel):
    browse_id: str
    title: str
    type: str = "Album"
    artist: str
    year: Optional[str] = None
    track_count: int = 0
    duration: Optional[str] = None
    thumbnail_url: str = ""
    tracks: list[SearchResult] = []


class ChartsResponse(BaseModel):
    country: str
    songs: list[SearchResult] = []
    artists: list[ArtistSearchResult] = []

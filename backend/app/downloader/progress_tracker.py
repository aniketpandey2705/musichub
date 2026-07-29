from dataclasses import dataclass, field
from typing import Optional


@dataclass
class DownloadProgress:
    download_id: str
    status: str = "pending"
    progress: float = 0.0
    speed: Optional[str] = None
    eta: Optional[int] = None
    file_size: Optional[int] = None
    error_message: Optional[str] = None
    file_path: Optional[str] = None


# In-memory store for live download progress
_progress_store: dict[str, DownloadProgress] = {}


def set_progress(download_id: str, progress: DownloadProgress) -> None:
    _progress_store[download_id] = progress


def get_progress(download_id: str) -> Optional[DownloadProgress]:
    return _progress_store.get(download_id)


def remove_progress(download_id: str) -> None:
    _progress_store.pop(download_id, None)

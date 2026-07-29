import re
from pathlib import Path


def safe_filename(name: str, max_length: int = 100) -> str:
    """Sanitize a string so it is safe to use as a filename on all platforms.

    Rules:
    - Strip leading/trailing whitespace
    - Replace characters that are illegal on Windows/macOS/Linux with a space
    - Collapse consecutive spaces/underscores
    - Truncate to *max_length* characters
    - Fall back to 'audio' if the result is empty
    """
    # Characters illegal on Windows: \ / : * ? " < > |
    # Plus null byte and control characters
    cleaned = re.sub(r'[\\/:*?"<>|\x00-\x1f]', ' ', name)
    cleaned = re.sub(r'[ _]+', ' ', cleaned).strip()
    # Truncate
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].rstrip()
    return cleaned or 'audio'


def get_file_extension(path: Path) -> str:
    return path.suffix.lstrip('.')


def resolve_unique_path(desired: Path) -> Path:
    """If *desired* already exists, append (2), (3) etc. until unique."""
    if not desired.exists():
        return desired
    stem = desired.stem
    suffix = desired.suffix
    parent = desired.parent
    counter = 2
    while True:
        candidate = parent / f"{stem} ({counter}){suffix}"
        if not candidate.exists():
            return candidate
        counter += 1

from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./musichub.db"
    DOWNLOADS_DIR: str = "./downloads"
    MAX_CONCURRENT_DOWNLOADS: int = 3
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"


settings = Settings()
DOWNLOADS_PATH = Path(settings.DOWNLOADS_DIR)
DOWNLOADS_PATH.mkdir(exist_ok=True)

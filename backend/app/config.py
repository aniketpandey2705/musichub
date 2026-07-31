from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./musichub.db"
    DOWNLOADS_DIR: str = "./downloads"
    MAX_CONCURRENT_DOWNLOADS: int = 3
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]
    SECRET_KEY: str = "super-secret-development-key-change-in-prod"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_DAYS: int = 30
    YOUTUBE_API_KEY: str | None = None
    REDIS_URL: str = "redis://localhost:6379/0"
    COBALT_URL: str = "http://localhost:9000"

    class Config:
        env_file = ".env"


settings = Settings()
DOWNLOADS_PATH = Path(settings.DOWNLOADS_DIR)
DOWNLOADS_PATH.mkdir(exist_ok=True)

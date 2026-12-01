from pydantic_settings import BaseSettings
from pydantic import Field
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
    ytdlp_cookies_file: str | None = Field(default=None, description="Path to the cookies file for ytdlp")
    YTDLP_OAUTH_FILE: str | None = Field(default=None, description="Path to youtube-oauth2.json file for yt-dlp")
    SUPABASE_URL: str | None = None
    SUPABASE_SERVICE_ROLE_KEY: str | None = None
    SUPABASE_ANON_KEY: str | None = None
    SUPABASE_JWT_SECRET: str | None = None
    YTMUSIC_OAUTH_FILE: str | None = None
    YTMUSIC_OAUTH_JSON: str | None = None
    YTMUSIC_CLIENT_ID: str | None = None
    YTMUSIC_CLIENT_SECRET: str | None = None

    # Security & DoS Hardening
    TRUST_PROXY_HEADERS: bool = False
    GLOBAL_RATE_LIMIT_PER_MINUTE: int = 300
    MAX_REQUEST_BODY_BYTES: int = 2 * 1024 * 1024
    ENABLE_API_DOCS: bool = True


    class Config:
        env_file = ".env"
        extra = "ignore"



settings = Settings()
DOWNLOADS_PATH = Path(settings.DOWNLOADS_DIR)
DOWNLOADS_PATH.mkdir(exist_ok=True)

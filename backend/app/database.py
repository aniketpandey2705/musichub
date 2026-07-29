from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from app.config import settings
from typing import AsyncGenerator


engine = create_async_engine(settings.DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


async def init_db() -> None:
    async with engine.begin() as conn:
        # Import ALL models to register them with Base.metadata before create_all.
        # Each class must be imported even if unused here — omitting one means its
        # table is never created on a fresh database.
        from app.models.models import Download, SearchHistory, PlayerSession, PlayHistory, Playlist, PlaylistSong  # noqa: F401
        await conn.run_sync(Base.metadata.create_all)

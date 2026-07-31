# MusicHub Backend

FastAPI REST API for YouTube music search and audio download.

## Stack

- **FastAPI** — async web framework
- **yt-dlp** — YouTube data extraction and download
- **FFmpeg** — audio conversion (MP3)
- **SQLAlchemy 2.0 async** — ORM (SQLite by default, PostgreSQL-ready)
- **aiosqlite** — async SQLite driver
- **Pydantic v2** — request/response validation

## Setup

```powershell
# Create and activate virtualenv
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install
pip install -r requirements.txt

# Configure
copy .env.example .env
# Edit .env if needed

# Run
uvicorn app.main:app --reload --port 8000
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./musichub.db` | DB connection string |
| `DOWNLOADS_DIR` | `./downloads` | Where audio files are saved |
| `MAX_CONCURRENT_DOWNLOADS` | `3` | Parallel download workers |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | Allowed frontend origins |

## Folder Structure

```
app/
├── main.py          App factory, lifespan, CORS
├── config.py        Settings via pydantic-settings + .env
├── database.py      SQLAlchemy async engine, session, Base
├── api/
│   ├── router.py    Mounts all routers under /api/v1
│   ├── search.py    GET /search
│   ├── download.py  POST /download, GET status/stream/file, DELETE
│   └── history.py   GET/DELETE history
├── services/
│   ├── search_service.py    yt-dlp search + history save
│   ├── download_service.py  Queue, workers, progress tracking
│   └── history_service.py  DB queries for history
├── downloader/
│   ├── ytdlp_client.py     yt-dlp wrapper (search + download)
│   └── progress_tracker.py In-memory progress store
├── models/
│   └── models.py    SQLAlchemy ORM: Download, SearchHistory
├── schemas/
│   ├── search.py    SearchResult, SearchResponse
│   └── download.py  DownloadRequest, DownloadStatus, HistoryItem
└── utils/
    ├── logger.py    Structured stdout logger
    └── file_utils.py Filename sanitization helpers
```

## Download Architecture

1. `POST /download` enqueues a job into `asyncio.Queue`
2. Background workers (one per `MAX_CONCURRENT_DOWNLOADS`) pick jobs up
3. yt-dlp `progress_hooks` update an in-memory `DownloadProgress` dict
4. `GET /download/{id}/status` reads from DB + in-memory store
5. `GET /download/{id}/stream` SSE endpoint emits live progress every 500ms
6. On completion, file path and size are persisted to SQLite

## Optimization and Edge Caching

The backend is optimized for low latency with a shared Redis fast-path layer and HTTP connection pooling.
However, to serve audio streams at true scale, **an edge proxy cache (like NGINX or a CDN) is highly recommended**.
A proxy can cache the `GET /player/stream/{video_id}` endpoint based on the `Range` and `video_id`, completely bypassing the Python backend and yt-dlp/Cobalt resolvers for popular tracks.

Example NGINX config snippet:
```nginx
proxy_cache_path /tmp/nginx_cache levels=1:2 keys_zone=audio_cache:10m max_size=10g inactive=60m use_temp_path=off;

location /player/stream/ {
    proxy_cache audio_cache;
    proxy_cache_key "$request_uri$http_range";
    proxy_cache_valid 200 206 1h;
    proxy_pass http://localhost:8000;
}
```

## Switching to PostgreSQL

```bash
pip install asyncpg
```

In `.env`:
```
DATABASE_URL=postgresql+asyncpg://user:password@localhost/musichub
```

That's it. No code changes needed.

## FFmpeg

Required for MP3 conversion. Must be on system PATH.

- Windows: `winget install ffmpeg`
- macOS: `brew install ffmpeg`
- Ubuntu: `sudo apt install ffmpeg`

Without FFmpeg, MP3 downloads will fail. M4A downloads work without it.

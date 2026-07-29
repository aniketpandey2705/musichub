# MusicHub

YouTube music search and downloader. REST API backend + React frontend.

```
projectsong/
├── backend/     FastAPI + yt-dlp + SQLite
└── frontend/    React + TypeScript + Vite + Tailwind
```

---

## Requirements

| Tool | Version |
|------|---------|
| Python | 3.11+ |
| Node.js | 18+ |
| FFmpeg | Any recent (must be on PATH) |

> **FFmpeg** is required for MP3 conversion. M4A downloads work without it.
> Install: https://ffmpeg.org/download.html  
> On Windows: `winget install ffmpeg` or `choco install ffmpeg`

---

## Backend Setup

```powershell
cd backend

# Create virtual environment
python -m venv venv

# Activate (Windows PowerShell)
.\venv\Scripts\Activate.ps1

# Activate (Windows CMD)
.\venv\Scripts\activate.bat

# Install dependencies
pip install -r requirements.txt

# Copy environment file
copy .env.example .env

# Start the API server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API is now running at: http://localhost:8000  
Docs (Swagger UI): http://localhost:8000/docs  
Health check: http://localhost:8000/health

---

## Frontend Setup

```powershell
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

App is now running at: http://localhost:5173

The Vite dev server proxies all `/api` requests to `http://localhost:8000` automatically.

---

## Both servers must be running at the same time.

Open two terminals — one for backend, one for frontend.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v1/search?q=&limit=` | Search YouTube |
| `POST` | `/api/v1/download` | Start a download |
| `GET` | `/api/v1/download/{id}/status` | Poll progress |
| `GET` | `/api/v1/download/{id}/stream` | SSE progress stream |
| `DELETE` | `/api/v1/download/{id}` | Cancel download |
| `GET` | `/api/v1/download/{id}/file` | Download the file |
| `GET` | `/api/v1/history/downloads` | Download history |
| `DELETE` | `/api/v1/history/downloads` | Clear history |
| `GET` | `/api/v1/history/searches` | Recent searches |
| `DELETE` | `/api/v1/history/searches` | Clear search history |

---

## Database

SQLite by default (`backend/musichub.db`). To switch to PostgreSQL:

1. Install: `pip install asyncpg`
2. In `backend/.env`, change:
   ```
   DATABASE_URL=postgresql+asyncpg://user:password@localhost/musichub
   ```

No code changes needed — SQLAlchemy handles the rest.

---

## Downloaded Files

Files are saved to `backend/downloads/`. They are served via the API at  
`GET /api/v1/download/{id}/file`.

---

## Switching to production (mobile/desktop clients)

The backend is a standalone REST API. Any Android, iOS, Windows, or macOS app  
can use the same API by pointing to the server's IP/domain:

```
Base URL: http://your-server-ip:8000/api/v1
```

No frontend changes needed — backend and frontend are fully decoupled.

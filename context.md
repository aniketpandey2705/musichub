# MusicHub — Complete Codebase Context & Architecture Reference

> **Purpose of this file**: This document serves as a persistent context guide for AI assistants and developers working on the MusicHub codebase. It contains a complete architectural overview, codebase structure, data flows, API contracts, environment configuration, and local development setup instructions.

---

## 1. Project Overview

**MusicHub** is a self-hosted, full-stack music streaming, discovery, and offline downloading platform powered by YouTube and YouTube Music. It is organized as a monorepo containing three core applications:

1. **`backend/`**: High-performance asynchronous REST API built with FastAPI, SQLAlchemy 2.0 (async), yt-dlp, ytmusicapi, and Supabase.
2. **`frontend/`**: Modern desktop/mobile web application built with React 18, Vite, TypeScript, Tailwind CSS, and Zustand.
3. **`mobile/`**: Cross-platform iOS and Android mobile app built with React Native 0.81.5, Expo SDK 54, Expo Audio, and React Navigation.

---

## 2. Technology Stack

| Layer | Primary Technologies | Key Libraries & Packages |
| :--- | :--- | :--- |
| **Backend API** | Python 3.11 / 3.12, FastAPI, Uvicorn | `yt-dlp`, `ytmusicapi`, `SQLAlchemy[asyncio]`, `asyncpg`, `aiosqlite`, `pydantic v2`, `pydantic-settings`, `httpx`, `mutagen`, `Pillow`, `cachetools`, `PyJWT`, `supabase` |
| **Web Frontend** | React 18, Vite 5, TypeScript | `zustand`, `@tanstack/react-query`, `framer-motion`, `lucide-react`, `tailwindcss`, `axios`, `react-rnd`, `react-router-dom` |
| **Mobile App** | React Native 0.81.5, Expo SDK 54 | `expo-audio`, `@react-navigation`, `zustand`, `@tanstack/react-query`, `expo-image-colors`, `react-native-reanimated`, `expo-secure-store`, `expo-file-system`, `expo-blur` |
| **Monorepo Tools** | Turborepo (`turbo.json`), npm | Fast incremental builds and task orchestration |
| **External Services** | Supabase (PostgreSQL + Auth), YouTube Music, YouTube Data API v3, LRCLIB (synced lyrics), FFmpeg (system audio processing) |

---

## 3. Monorepo Directory Structure

```
musichub/
├── backend/                        # FastAPI application
│   ├── app/
│   │   ├── api/                    # API Route Handlers & Dependencies
│   │   │   ├── auth.py             # User signup, login, logout, /me via Supabase
│   │   │   ├── contract.py         # Standardized API response format & error handlers
│   │   │   ├── deps.py             # Auth dependency (supports both cookies & Bearer tokens)
│   │   │   ├── download.py         # Download queue, SSE stream progress, file delivery
│   │   │   ├── favorites.py        # User liked tracks management
│   │   │   ├── history.py          # Play, search, and download history
│   │   │   ├── player.py           # Audio streaming proxy, play logger, lyrics endpoint
│   │   │   ├── playlists.py        # Playlist CRUD, track management, reordering
│   │   │   ├── router.py           # Master APIRouter aggregating all v1 subrouters
│   │   │   ├── search.py           # Search endpoint with sorting, filtering, and palettes
│   │   │   └── system.py           # Health checks, yt-dlp status, quota tracking
│   │   ├── downloader/             # Audio Extraction & yt-dlp Layer
│   │   │   ├── progress_tracker.py # In-memory download progress & status tracking
│   │   │   ├── source_errors.py    # Error classification (bot detection, rate limits)
│   │   │   └── ytdlp_client.py     # Pure yt-dlp audio downloader, stream resolver, cookies
│   │   ├── models/
│   │   │   └── models.py           # SQLAlchemy declarative models (Postgres / SQLite)
│   │   ├── schemas/                # Pydantic schemas (download, player, search, etc.)
│   │   ├── services/               # Business Logic Layer
│   │   │   ├── cleanup_service.py  # Periodic purge of temporary audio files and sessions
│   │   │   ├── download_service.py # Async download queue worker & progress hooks
│   │   │   ├── favorite_service.py # Like/unlike song interactions
│   │   │   ├── history_service.py  # Playback and search history logging
│   │   │   ├── palette_service.py  # Dominant color extraction from album thumbnails
│   │   │   ├── player_service.py   # Record play events into user history
│   │   │   ├── playlist_service.py # Playlist operations & track reordering
│   │   │   ├── search_service.py   # Aggregated search (YTMusic + YouTube API + yt-dlp)
│   │   │   ├── track_service.py    # Track metadata upserting into database
│   │   │   └── ytmusic.py          # ytmusicapi client, LRCLIB synced lyrics integration
│   │   ├── utils/
│   │   │   ├── error_messages.py   # User-friendly error message mappings
│   │   │   ├── file_utils.py       # Safe filenames, path resolution
│   │   │   └── logger.py           # Standardized logger
│   │   ├── config.py               # Settings loaded from environment variables
│   │   ├── database.py             # Async engine, sessionmaker, init_db
│   │   ├── http_client.py          # Shared httpx.AsyncClient singleton
│   │   ├── main.py                 # FastAPI application factory, lifespan, CORS, error middleware
│   │   └── redis_client.py         # Redis client with built-in in-memory fallback
│   ├── downloads/                  # Directory for completed/cached audio files
│   ├── .env                        # Local backend environment configuration
│   ├── .env.example                # Sample backend environment variables
│   ├── alembic.ini                 # Database migrations config
│   ├── musichub.db                 # Local SQLite database (when PostgreSQL is not active)
│   └── requirements.txt            # Python dependencies
│
├── frontend/                       # Web Frontend (React + Vite)
│   ├── src/
│   │   ├── api/                    # Axios API clients matching backend routes
│   │   │   ├── auth.ts             # Login, signup, logout, /me
│   │   │   ├── client.ts           # Axios instance with credentials & interceptors
│   │   │   ├── download.ts         # Download requests & status
│   │   │   ├── errors.ts           # Standard API error handling
│   │   │   ├── favorites.ts        # Like / unlike APIs
│   │   │   ├── history.ts          # Play / search / download history APIs
│   │   │   ├── player.ts           # Stream initialization & play reporting
│   │   │   ├── playlists.ts        # Playlist CRUD
│   │   │   ├── search.ts           # Search querying
│   │   │   └── system.ts           # System health & quota APIs
│   │   ├── components/             # Reusable UI components
│   │   │   ├── ConfirmDialog.tsx   # Generic confirmation modal
│   │   │   ├── DownloadModal.tsx   # Format selection dialog (MP3 320k vs M4A)
│   │   │   ├── DownloadQueue.tsx   # Active download queue drawer & progress bars
│   │   │   ├── FullPlayer.tsx      # Immersive full-screen player with lyrics & queue
│   │   │   ├── Layout.tsx          # Main layout shell with sidebar & player dock
│   │   │   ├── Player.tsx          # Bottom audio player dock with media controls
│   │   │   ├── PlayerQueue.tsx     # Current playlist queue panel
│   │   │   ├── ProtectedRoute.tsx  # Authentication route guard
│   │   │   ├── SearchBar.tsx       # Search input with debounced suggestions
│   │   │   ├── SearchResults.tsx   # Search results grid/list
│   │   │   ├── SongCard.tsx        # Track card with hover actions & cover art
│   │   │   ├── WaveformScrubber.tsx# Interactive audio seek waveform
│   │   │   └── playerControls.tsx  # Play, pause, skip, shuffle, repeat controls
│   │   ├── pages/                  # Route views
│   │   │   ├── Downloads.tsx       # Download manager view
│   │   │   ├── Favorites.tsx       # Liked tracks view
│   │   │   ├── History.tsx         # Recently played & searched
│   │   │   ├── Home.tsx            # Discovery dashboard, quick mixes, recently played
│   │   │   ├── Login.tsx           # Authentication login page
│   │   │   ├── Playlists.tsx       # Playlist management page
│   │   │   ├── Settings.tsx        # Audio quality, storage, account settings
│   │   │   └── Signup.tsx          # New user registration page
│   │   ├── stores/                 # Zustand state management stores
│   │   │   ├── authStore.ts        # User identity & token state
│   │   │   ├── downloadStore.ts    # Download jobs, progress, cancel actions
│   │   │   ├── libraryStore.ts     # Playlists, liked tracks, offline cache
│   │   │   ├── playerStore.ts      # Current track, HTMLAudioElement, queue, lyrics, shuffle
│   │   │   ├── searchStore.ts      # Active query and filter state
│   │   │   └── toastStore.ts       # Global toast notification queue
│   │   ├── App.tsx                 # Routing table & providers
│   │   ├── index.css               # Global Tailwind directives & dark theme styling
│   │   └── main.tsx                # React DOM entry point
│   ├── .env                        # Frontend environment config (VITE_API_BASE_URL)
│   ├── package.json                # Frontend npm scripts & dependencies
│   ├── tailwind.config.ts          # Tailwind theme & color tokens
│   └── vite.config.ts              # Vite config with /api proxy to http://localhost:8000
│
├── mobile/                         # Mobile App (React Native + Expo)
│   ├── src/
│   │   ├── api/                    # Mobile API layer (mirrors web API with Bearer token)
│   │   ├── components/             # Mobile UI components (MiniPlayer, TrackItem, etc.)
│   │   ├── constants/              # Colors, typography, spacing themes
│   │   ├── hooks/                  # Custom hooks (e.g. useAudioPlayer, useTheme)
│   │   ├── navigation/             # BottomTabNavigator & RootStackNavigator
│   │   ├── screens/                # Screen views
│   │   │   ├── HomeScreen.tsx      # Dashboard, quick picks, recently played
│   │   │   ├── SearchScreen.tsx    # Search input, live results, search history
│   │   │   ├── LibraryScreen.tsx   # Liked songs, playlists, downloads hub
│   │   │   ├── FullPlayerScreen.tsx# Immersive player with synced lyrics & artwork gradient
│   │   │   ├── PlaylistDetailScreen.tsx # Playlist tracks view & edit
│   │   │   ├── DownloadsScreen.tsx # Offline tracks manager
│   │   │   ├── LoginScreen.tsx     # Supabase login form
│   │   │   ├── SignupScreen.tsx    # Supabase registration form
│   │   │   └── SettingsScreen.tsx  # Audio stream quality, cache clear, sign out
│   │   ├── stores/                 # Zustand stores (authStore, playerStore, downloadStore)
│   │   └── types/                  # Shared mobile TypeScript interfaces
│   ├── App.tsx                     # Main Expo entry, font loading, navigation container
│   ├── app.json                    # Expo configuration (bundle ID, permissions, icon)
│   ├── .env                        # Mobile environment config (EXPO_PUBLIC_API_BASE_URL)
│   └── package.json                # Mobile dependencies (Expo SDK 54, React Native 0.81.5)
│
├── oauth.json                      # Optional YouTube OAuth token file for yt-dlp
├── www.youtube.com_cookies.txt     # Optional Netscape cookie file to prevent YouTube bot detection
├── turbo.json                      # Turborepo task pipeline configuration
├── mobile_app_design_spec.md       # Detailed UX/UI and endpoint spec for the mobile app
└── README.md                       # Project quick start and overview
```

---

## 4. Core Architecture & Data Flows

### 4.1 Authentication Architecture
- **Provider**: Supabase Auth (email/password).
- **Dual Client Support** in `backend/app/api/deps.py`:
  - **Web Frontend**: Uses secure HTTP-only cookie `session_token`. Automatic with credentials.
  - **Mobile App**: Uses HTTP header `Authorization: Bearer <access_token>`. Tokens stored securely via `expo-secure-store`.
- **In-Memory Token Cache**: Validated JWT tokens are cached for 5 minutes (`TTLCache`) to eliminate unnecessary network round-trips to Supabase on every request.

### 4.2 Search Flow
- **Primary Source**: `ytmusicapi` (`search_ytmusic_songs`) provides rich metadata (clean song titles, verified artists, album names, high-resolution album art).
- **Secondary Fallbacks**: If YTMusic fails or rate limits, falls back to YouTube Data API v3 or yt-dlp `ytsearch` extract_flat.
- **Palette Extraction**: `backend/app/services/palette_service.py` extracts vibrant primary/secondary colors from album art so clients can render dynamic, album-matched gradients.

### 4.3 Media Playback & Audio Streaming
- **Stream Proxy**: `GET /api/v1/player/stream/{video_id}`.
- **How it works**:
  1. Backend queries `yt-dlp` for the best audio stream URL (`bestaudio/best`).
  2. Stream URLs are cached in Redis / in-memory for 2 hours.
  3. The backend proxies audio bytes directly using `httpx.AsyncClient` streaming with support for HTTP `Range` headers (enabling instant audio scrubbing and seeking).
  4. If YouTube returns `403 Forbidden` (expired stream URL signature), the backend automatically invalidates the cache, resolves a fresh stream URL, and retries seamlessly.

### 4.4 Synchronized Lyrics
- **Endpoint**: `GET /api/v1/player/lyrics/{video_id}`.
- **Source 1 (High Priority)**: **LRCLIB** (`https://lrclib.net`). Returns millisecond-accurate synchronized lyrics in `.lrc` format (`[mm:ss.xx] Lyrics line`).
- **Source 2 (Fallback)**: YTMusic watch playlist lyrics endpoint (`get_watch_playlist` -> `get_lyrics`).

### 4.5 Offline Downloading & Audio Processing
- **Format Options**: MP3 (320 kbps) or M4A (AAC).
- **Worker Queue**: `asyncio.Queue` with a configurable number of background worker tasks (`MAX_CONCURRENT_DOWNLOADS=3`).
- **Post-Processing Pipeline**:
  - `yt-dlp` extracts audio stream.
  - **FFmpeg** converts audio to desired format and encodes metadata (ID3v2 tags: Title, Artist, Album).
  - High-res album art is fetched and embedded directly into the audio container (`EmbedThumbnail`).
- **Real-Time Progress**: Clients listen to `GET /api/v1/download/{download_id}/stream` via **Server-Sent Events (SSE)** for continuous speed, percentage, and ETA updates.

---

## 5. Database Schema & Models (`backend/app/models/models.py`)

MusicHub uses SQLAlchemy 2.0. By default it runs with **SQLite** (`musichub.db`), but in production or with the provided `.env`, it connects to **Supabase PostgreSQL** via `asyncpg`.

1. **`tracks`**:
   - `id` (String, PK - YouTube video ID)
   - `title`, `channel` (artist), `thumbnail_url`, `duration`, `album_name`, `created_at`.
2. **`user_track_interactions`**:
   - `user_id` (UUID, FK -> `auth.users.id`, PK)
   - `track_id` (String, FK -> `tracks.id`, PK)
   - `is_liked` (Boolean), `is_downloaded` (Boolean), `last_played_at`, timestamps.
3. **`play_events`**:
   - `id` (Integer, PK), `user_id` (UUID, FK), `track_id` (String, FK), `context` (playlist_id/search), `played_at`.
4. **`playlists`**:
   - `id` (String UUID, PK), `user_id` (UUID, FK), `title`, `sort_order`, timestamps.
5. **`playlist_tracks`**:
   - `id` (String UUID, PK), `playlist_id` (FK), `track_id` (FK), `sort_order`, `added_at`.
6. **`search_history`**:
   - `id` (Integer, PK), `user_id` (UUID, FK), `query`, `created_at`.

---

## 6. Standard API Contract (`backend/app/api/contract.py`)

All API endpoints follow a unified response structure:
- **Success Response**:
  ```json
  {
    "data": { ... },
    "meta": { ... }
  }
  ```
- **Error Response**:
  ```json
  {
    "error": {
      "code": "RATE_LIMITED",
      "message": "Too many requests. Please wait a moment and try again.",
      "retryable": true,
      "correlation_id": "uuid",
      "details": null
    }
  }
  ```
- Error codes include: `VALIDATION_ERROR`, `NOT_AUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `BOT_DETECTED`, `SOURCE_UNAVAILABLE`, `NETWORK_ERROR`, `INTERNAL_ERROR`.

---

## 7. Environment Variables & Credentials

### `backend/.env`
```ini
# Database: SQLite (local fallback) or PostgreSQL (Supabase pooler)
DATABASE_URL=sqlite+aiosqlite:///./musichub.db
DOWNLOADS_DIR=./downloads
MAX_CONCURRENT_DOWNLOADS=3
CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]
SECRET_KEY=super-secret-development-key-change-in-prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_DAYS=30

# YouTube Scraping
YOUTUBE_API_KEY=...
YTDLP_COOKIES_FILE=../www.youtube.com_cookies.txt

# Supabase Auth & Database
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_ANON_KEY=...
SUPABASE_JWT_SECRET=...
```

### `frontend/.env`
```ini
# Empty or commented out defaults to local Vite proxy (http://localhost:8000)
# VITE_API_BASE_URL=http://localhost:8000
```

### `mobile/.env`
```ini
# For physical phone testing via Expo Go: use machine's Wi-Fi IPv4 address
EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LOCAL_IP>:8000
# For emulator:
# EXPO_PUBLIC_API_BASE_URL=http://localhost:8000
```

---

## 8. Development Setup & Prerequisites

### System Prerequisites
1. **Node.js 18+ (Node 24 LTS / Current installed)**.
   - Fix for PowerShell script execution blocking `npm`:
     ```powershell
     Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force
     ```
2. **Git**: Required for repository management and npm/expo dependencies:
   ```powershell
   winget install --id Git.Git -e --source winget
   ```
3. **FFmpeg**: **Mandatory** for audio conversion (MP3 tagging, album art embedding in yt-dlp):
   ```powershell
   winget install --id Gyan.FFmpeg -e --source winget
   ```
4. **Python 3.11 or 3.12**:
   - *Note on Python 3.14*: Python 3.14 is a preview release and lacks pre-compiled binary wheels for dependencies like `pydantic-core==2.18.2` and `Pillow==10.4.0`. Use Python 3.12 for guaranteed 100% pre-compiled wheel compatibility:
     ```powershell
     winget install --id Python.Python.3.12 -e --source winget
     ```

### Running the Project

#### 1. Backend (FastAPI)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

#### 2. Web Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
- Web App: `http://localhost:5173`

#### 3. Mobile App (Expo)
```powershell
cd mobile
npm install
npx expo start
```
- Press `a` for Android Emulator, or scan the QR code with **Expo Go** on a physical phone on the same Wi-Fi network.

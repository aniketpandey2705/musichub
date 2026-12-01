<div align="center">
  <img src="frontend/public/images/audixel-geometric-logo.svg" alt="Audixel Logo" width="96" height="96" />
  <h1>Audixel</h1>
  <p><strong>An open-source, experience-driven music player and personal listening analytics platform.</strong></p>

  <p>
    <a href="#overview">Overview</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#contributing">Contributing</a> •
    <a href="#license--legal-notice">License</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
    <img src="https://img.shields.io/badge/Frontend-React%20%7C%20TypeScript%20%7C%20Electron-61DAFB" alt="Frontend Stack" />
    <img src="https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11%2B-009688" alt="Backend Stack" />
  </p>
</div>

---

## Overview

**Audixel** is an open-source desktop and web music player built around immersive playback experiences and personal listening analytics. Rather than acting as a media host or catalog, Audixel provides a customizable interface for playback, synchronized kinetic lyrics, visual themes, and personal listening insights — powered exclusively by open-source tools.

### Core Capabilities

- **Experience Mode & Synchronized Lyrics**
  - **Multiple Lyric Arrangements**: *Random Lines*, *Chatbox* (3-bubble alternating conversation), and *Kinetic Words* (word-by-word spatial reveal with rack-focus blur).
  - **Live Customization**: Retractable controls for text color, arrangement switching, and per-track timing sync (`±0.2s` steps).
  - **Dual Theme System**: Obsidian dark theme and elevated light theme with ambient album-palette backdrops.
- **Audio Pipeline & Offline Caching**
  - High-bitrate streaming with real-time progress scrubbers, waveform highlights, and automatic 24-hour stream cache cleanup.
  - Persistent local downloads (`Music/ProjectSong`) for offline playback.
- **Personal Listening Analytics**
  - Tracks play history, top artists, weekly mixes, and personalized recommendations strictly for your own account insights.
- **Persistent Authentication**
  - Supabase-backed session management with automatic token refresh, profile metadata (`name`, `username`, `bio`), and built-in Terms & Privacy views (`/legal`).

---

## Architecture

Audixel is organized as a monorepo with decoupled frontend, backend, and mobile clients:

```text
projectsong/
├── frontend/
│   ├── electron/                 # Electron main & preload processes (frameless window, media protocol)
│   └── src/
│       ├── api/                  # Axios client with single-flight token refresh & endpoint wrappers
│       ├── components/
│       │   ├── experience/       # Modular Experience Mode views (Single, Chatbox, Scatter, Ambient, Sync)
│       │   ├── player-ui/        # Modular FullPlayer subcomponents (Header, Customizer, Artwork, Scrubber, Transport)
│       │   └── ...
│       ├── pages/                # Route views (Home, Search, Library, Playlists, Settings, Auth, Legal)
│       └── stores/               # Zustand state stores (Auth, Player, Library, Theme, Toast)
├── backend/
│   └── app/
│       ├── api/                  # FastAPI routers (auth, player, search, playlists, history, system)
│       ├── models/               # SQLAlchemy async ORM models
│       └── utils/                # Logging, rate limiting, and stream utilities
└── mobile/                       # Expo / React Native client
```

### Open-Source Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & Desktop** | React 18, TypeScript, Vite, Electron, Tailwind CSS, Framer Motion, Zustand, TanStack Query v5, Lucide React |
| **Backend** | FastAPI, Python 3.11+, SQLAlchemy 2.0 (Async), Pydantic, SQLite / PostgreSQL |
| **Media & Auth Tooling** | FFmpeg, `yt-dlp`, Supabase Auth |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 18.0.0`
- **Python** `>= 3.11`
- **FFmpeg** available in system `PATH`:
  - **Windows**: `winget install Gyan.FFmpeg`
  - **macOS**: `brew install ffmpeg`
  - **Linux**: `sudo apt install ffmpeg`

### 1. Start the Backend

```bash
cd backend
python -m venv venv

# Activate virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # On Windows PowerShell: copy .env.example .env

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Base URL: `http://localhost:8000`
- OpenAPI Docs: `http://localhost:8000/docs`

### 2. Start the Frontend & Electron Desktop App

```bash
cd frontend
npm install
npm run dev
```

- Web Dev Server: `http://localhost:5173`
- Launches the Electron desktop shell with hot-reloading.

### 3. Start the Mobile Client (Optional)

```bash
cd mobile
npm install
cp .env.example .env   # On Windows PowerShell: copy .env.example .env
npx expo start
```

---

## Configuration & API Overview

### Key Environment Variables (`backend/.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | `sqlite+aiosqlite:///./musichub.db` | Async database connection string |
| `DOWNLOADS_DIR` | `./downloads` | Server-side download storage path |
| `MAX_CONCURRENT_DOWNLOADS` | `3` | Maximum concurrent audio conversions |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | Allowed client origins |

### Core API Endpoints (`/api/v1`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/auth/signup` | Register user account with profile metadata (`name`, `username`) |
| `POST` | `/auth/login` | Authenticate and issue access + refresh tokens |
| `POST` | `/auth/refresh` | Exchange refresh token for a fresh session |
| `GET` / `PATCH` | `/auth/me` / `/auth/me/profile` | Retrieve or update user profile metadata |
| `GET` | `/search?q=<query>` | Search tracks, artists, and albums |
| `POST` / `GET` | `/download`, `/download/{id}/stream` | Queue downloads and stream SSE progress |
| `GET` | `/playlists`, `/favorites`, `/history` | Manage library collections and listening analytics |

---

## Contributing

Contributions from developers, designers, and audio enthusiasts are welcome. Please follow these guidelines to keep the codebase clean and maintainable.

### Development Workflow

1. **Fork & Clone** the repository.
2. **Create a focused branch** using a clear prefix:
   - `feat/<short-name>` for new features
   - `fix/<short-name>` for bug fixes
   - `refactor/<short-name>` for structural improvements
   - `docs/<short-name>` for documentation updates
3. **Follow Module Boundaries**:
   - Keep `FullPlayer.tsx` and `ExperienceLyrics.tsx` as lightweight orchestrators — place new Experience Mode layouts under `frontend/src/components/experience/` and player controls under `frontend/src/components/player-ui/`.
   - Keep playback time subscriptions RAF-driven (`subscribeToPlaybackTime`) to avoid parent component re-renders at 60fps.
   - Ensure new UI elements respect Electron's 32px `titleBarOverlay` safe zone (`pt-10` / `WebkitAppRegion: 'no-drag'`).
4. **Verify Before Opening a PR**:
   ```bash
   # Frontend type-check & production build
   cd frontend
   npx tsc --noEmit
   npm run build

   # Backend syntax check
   cd ../backend
   python -m py_compile app/main.py app/api/auth.py
   ```
5. **Open a Pull Request** describing what changed, why it was needed, and how it was tested (include screenshots/recordings for UI changes).

### Good Areas to Contribute

- New **Experience Mode** lyric arrangements or ambient visualizers
- **Listening Analytics** charts and insights (genre breakdowns, listening streaks)
- **Mobile (`mobile/`)** feature parity with the desktop player
- Unit and integration tests (`vitest` for frontend, `pytest` for backend)

---

## License & Legal Notice

Audixel is open-source software distributed under the **[MIT License](./LICENSE)**.

- **No Copyright Infringement**: Audixel does not host, distribute, sell, or sponsor any illegal copyright infringement or piracy. Users are solely responsible for ensuring they have the right to access any media played through the client.
- **Purely Experience & Analytics**: Built solely as an experience-based music player and personal listening analytics tool using open-source software only.

Maintained by **Aniket Pandey**.

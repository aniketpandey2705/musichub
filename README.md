<div align="center">
  <img src="frontend/public/images/audixel-geometric-logo.svg" alt="Audixel Logo" width="96" height="96" />
  <h1>Audixel</h1>
  <p><strong>An open-source, experience-driven music player and personal listening analytics platform.</strong></p>

  <p>
    <a href="#overview">Overview</a> •
    <a href="#app-screenshots">App Screenshots</a> •
    <a href="#install--setup">Install &amp; Setup</a> •
    <a href="#data-safety--privacy">Data Safety</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#contributing">Contributing</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-v0.1.2-FF2D55" alt="Current Version v0.1.2" />
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
    <img src="https://img.shields.io/badge/Frontend-React%20%7C%20TypeScript%20%7C%20Electron-61DAFB" alt="Frontend Stack" />
    <img src="https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11%2B-009688" alt="Backend Stack" />
  </p>
</div>

---

## Overview

**Audixel** (`v0.1.2`) is an open-source desktop and web music player built around immersive playback experiences, kinetic lyrics, and personal listening analytics — powered exclusively by open-source tools.

### Core Capabilities

- **Immersive Lyrics Modes**
  - **Experience Mode**: _Random Lines_, _Chatbox_ (3-bubble alternating conversation), and _Words_ (word-by-word spatial reveal) with _Edge Line_ or _Sound Aura_.
  - **Depth Mode**: 3D Z-axis depth lyrics with uneven word spacing, side-lane motion-blur particles, a top-left light-refracting clock, and WebGL curved-line liquid glass refraction over high-res album art.
  - **Airplane Mode**: Multi-directional 3D flight lyrics with curved arcs, flight-cockpit camera banking, vapor ribbon contrails, and sonic arrival rings.
  - **Aura & Classic Modes**: Centered word-synced stage with reactive edge plasma, or classic scrollable synced lyrics.
- **Enhanced Music Discovery**
  - Search **Songs, Artists, and Albums** with debounced typing and live suggestions.
  - Explore **Artist profiles** (top songs, albums, singles), **Album tracklists** (Play Album & **Save to Playlist**), and **Global / Regional Top Charts**.
- **Audio Pipeline, Cookies & Low RAM Mode**
  - Local Electron `yt-dlp` streaming with multi-client fallback, real-time progress scrubbers, and 24-hour `StreamCache` cleanup.
  - Optional in-app **YouTube Account Cookies** sign-in in Settings for age-restricted tracks.
  - **Low RAM Mode** toggle in Settings + capped canvas resolution (`dpr = 1`) and automatic mini-widget cleanup.

---

## App Screenshots

| Home Dashboard | My Music Library |
| :---: | :---: |
| ![Home Dashboard](docs/screenshots/home.jpg) | ![My Music Library](docs/screenshots/library.jpg) |

| Artist Profile &amp; Discovery Search | Liked Songs Collection |
| :---: | :---: |
| ![Artist Profile &amp; Discovery Search](docs/screenshots/artist-discovery.jpg) | ![Liked Songs Collection](docs/screenshots/liked-songs.jpg) |

| Now Playing — Full Player | Full Player with Synced Lyrics |
| :---: | :---: |
| ![Now Playing — Full Player](docs/screenshots/full-player.jpg) | ![Full Player with Synced Lyrics](docs/screenshots/full-player-lyrics.jpg) |

| Depth Mode (Glass Refraction &amp; Clock) | Aura Mode (Word-Synced Lyrics &amp; Edge Glow) |
| :---: | :---: |
| ![Depth Mode (Glass Refraction &amp; Clock)](docs/screenshots/depth-mode.jpg) | ![Aura Mode (Word-Synced Lyrics &amp; Edge Glow)](docs/screenshots/aura-mode.png) |

| Experience Mode — Chatbox Lyrics | Up Next Queue Drawer &amp; Smart Autoplay |
| :---: | :---: |
| ![Experience Mode — Chatbox Lyrics](docs/screenshots/experience-chatbox.png) | ![Up Next Queue Drawer &amp; Smart Autoplay](docs/screenshots/queue-drawer.jpg) |

| Playlists &amp; YT / Spotify Import | Profile &amp; Listening Stats |
| :---: | :---: |
| ![Playlists &amp; YT / Spotify Import](docs/screenshots/playlists.jpg) | ![Profile &amp; Listening Stats](docs/screenshots/profile-settings.jpg) |

| Sign In / Authentication |
| :---: |
| ![Sign In / Authentication](docs/screenshots/auth-login.jpg) |

---

## Install & Setup

### Current Version

- **Latest Release**: `v0.1.2`

### Option A: Desktop Installer (Windows)
### Option A: For Users — Install & Sign In (Windows Desktop)

1. Download or build `Audixel Setup 0.1.2.exe` (located in `frontend/release/` after building).
2. Run the installer and launch **Audixel**.
3. Sign in or create an account to sync your playlists, favorites, and listening history.
4. _(Optional)_ To play age-restricted YouTube tracks, open **Settings → System Health → YouTube Account Cookies** and click **Connect YouTube** to sign in once locally.
No coding tools or Python/Node setup required. Follow these steps to install **Audixel v0.1.2**:

#### Step 1: Download the Installer
1. Go to the **Releases** page (or use the shared `Audixel Setup 0.1.2.exe` file).
2. Download **`Audixel Setup 0.1.2.exe`** to your computer (e.g., your `Downloads` folder).

#### Step 2: Run the Installer
1. Double-click **`Audixel Setup 0.1.2.exe`**.
2. If Windows Defender SmartScreen shows *"Windows protected your PC"* (common for open-source apps without a paid code-signing certificate):
   - Click **More info** → **Run anyway**.
3. Wait a few seconds for the installer to finish — **Audixel** will launch automatically and add a shortcut to your Desktop / Start Menu.

#### Step 3: Create an Account or Sign In
1. On the welcome screen, choose **Sign Up** (if you are new) or **Sign In** (if you already have an account).
2. For **Sign Up**:
   - Enter your **Name**, **Username**, **Email**, and **Password**.
   - Click **Create Account** (if email verification is enabled, check your inbox and confirm your email, then return and sign in).
3. For **Sign In**:
   - Enter your **Email** and **Password**, then click **Sign In**.
   - Your session stays signed in automatically across app restarts until you explicitly log out.

#### Step 4: Quick First-Time Setup (Inside the App)
1. **Welcome Tour**: Follow or skip the short 5-step tour to learn shortcuts (`Ctrl + K` to search, `L` for lyrics, `E` for fullscreen modes).
2. **Play Your First Song**: Click **Search** (or press `Ctrl + K`), type any song, artist, or album, and click to play.
3. _(Optional)_ **Enable Age-Restricted Tracks**:
   - Open **Settings → System Health → YouTube Account Cookies** and click **Connect YouTube**.
   - Sign in with your Google/YouTube account in the popup window — your cookies stay 100% local on your PC.
4. _(Optional)_ **Low-Memory PCs**:
   - Open **Settings → System Health** and turn **Low RAM Mode** **On** to reduce memory usage.

### Option B: Run from Source (Development)

#### Prerequisites

- **Node.js** `>= 18.0.0`
- **Python** `>= 3.11`
- **FFmpeg** available in system `PATH`:
  - **Windows**: `winget install Gyan.FFmpeg`
  - **macOS**: `brew install ffmpeg`
  - **Linux**: `sudo apt install ffmpeg`

#### 1. Start the Backend (`FastAPI`)

```bash
cd backend
python -m venv venv

# Activate virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Windows PowerShell: copy .env.example .env

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Base URL: `http://localhost:8000`
- OpenAPI Docs: `http://localhost:8000/docs`

#### 2. Configure & Start the Frontend + Electron App

```bash
cd frontend
npm install
```

In `frontend/.env`:

- For **local backend testing**, comment out `VITE_API_BASE_URL` (uses `http://localhost:8000`).
- For **production builds**, set `VITE_API_BASE_URL` to your deployed backend URL.

Start development mode:

```bash
npm run dev
```

#### 3. Build Desktop Installer (`.exe`)

```bash
cd frontend
npm run build:electron
```

The packaged installer is generated in `frontend/release/`.

---

## Data Safety & Privacy

Audixel is designed with strict separation between **local media/auth files** and **minimal account data**:

- **What Stays 100% Local on Your Device**
  - **YouTube Account Cookies** (`%APPDATA%/audixel/yt-cookies.txt` and `persist:yt-auth` Electron session): Stored strictly on your local machine and passed only to your local `yt-dlp` binary for age-restricted playback. Never uploaded to Audixel's backend.
  - **Stream Cache & Offline Downloads**: Cached audio streams (`StreamCache`, auto-cleaned after 24 hours) and MP3 downloads (`Music/ProjectSong`) stay solely on your disk.
  - **UI Preferences**: Theme, Low RAM Mode, and Lyrics customization settings are stored in local app storage.
- **What Is Stored for Your Account**
  - Authentication tokens (via Supabase Auth), profile metadata (`name`, `username`, `bio`), saved playlists, liked tracks, and play/search history so your library syncs across sessions.
- **Zero Tracking or Data Selling**
  - Audixel contains **no third-party ad SDKs, analytics trackers, or telemetry**.
- **Full User Control**
  - You can clear stream caches, wipe local app data, or disconnect YouTube cookies anytime from **Settings**, or review full details inside the app at **Legal → Data Safety**.

---

## Architecture

```text
projectsong/
├── frontend/
│   ├── electron/                 # Electron main & preload processes (yt-dlp, cookies, mini-widget)
│   └── src/
│       ├── api/                  # Axios client with proactive JWT refresh & endpoint wrappers
│       ├── components/
│       │   ├── experience/       # Depth, Airplane, Single, Chatbox, Scatter & WebGL shaders
│       │   ├── player-ui/        # Modular FullPlayer subcomponents (Header, Customizer, Controls)
│       │   └── ...
│       ├── pages/                # Route views (Home, Search, Library, Playlists, Settings, Guide, Legal)
│       └── stores/               # Zustand state stores (Auth, Player, Library, Theme, Toast)
├── backend/
│   └── app/
│       ├── api/                  # FastAPI routers (auth, player, search, playlists, history, system)
│       ├── services/             # ytmusicapi search, artist/album/charts & palette services
│       └── models/               # SQLAlchemy async ORM models
└── mobile/                       # Expo / React Native client
```

---

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork & clone the repository, then create a focused branch (`feat/...`, `fix/...`, `docs/...`).
2. Keep `FullPlayer.tsx` and `ExperienceLyrics.tsx` as orchestrators — place new lyric modes under `frontend/src/components/experience/`.
3. Verify before opening a PR:
   ```bash
   cd frontend
   npm run build
   npm test
   ```

---

## License & Legal Notice

Audixel (`v0.1.2`) is open-source software distributed under the **[MIT License](./LICENSE)**.

- **No Copyright Infringement**: Audixel does not host, distribute, sell, or sponsor copyright infringement or piracy. Users are solely responsible for ensuring they have the right to access any media played through the client.

Maintained by **Aniket Pandey**.

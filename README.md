<div align="center">
  <img src="frontend/public/images/audixel-geometric-logo.svg" alt="Audixel Logo" width="120" height="120" style="border-radius: 24px;" />
  <br />
  <h1>Audixel</h1>
  <p><strong>A modern, open-source music player with a stunning UI and studio-grade playback experience.</strong></p>

  <p>
    <a href="#features">Features</a> •
    <a href="#ui--aesthetic-design">Design Philosophy</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#configuration">Configuration</a> •
    <a href="#license">License</a>
  </p>
</div>

---

## Overview

**Audixel** is an open-source, high-fidelity music streaming and desktop player crafted for audiophiles and design enthusiasts. Built with inspiration from modern, cutting-edge UI concepts across the internet, Audixel pairs a stunning, fluid visual aesthetic with a robust audio streaming and caching pipeline.

Whether you're listening offline, building personalized playlists, singing along with synced live lyrics, or enjoying continuous smart mixes, Audixel delivers a distraction-free, ad-free music listening experience.

---

## ✨ Features

- **🎨 Immersive & Stunning Interface**
  - Fluid, modern design crafted with inspiration from sleek web UI concepts, featuring dual **Light** and **Dark** themes.
  - Glassmorphic panels, dynamic gradient ambient backdrops, and fluid micro-animations.
  - Tailored typography featuring *Plus Jakarta Sans* and *Montserrat*.
  - Clean, compact navigation with responsive desktop and mini-player layouts.

- **🎵 Studio-Grade Audio Playback**
  - High-bitrate audio streaming pipeline with instant playback response.
  - Real-time stream buffer tracking with responsive progress scrubbers.
  - Comprehensive player controls: shuffle, repeat modes, keyboard shortcuts, volume normalization.
  - Audio formats: High-fidelity MP3 (320kbps) and M4A (AAC).

- **📜 Synchronized Live Lyrics**
  - Interactive, real-time scrolling lyrics synchronized with playback.
  - Jump directly to any stanza or verse with a single click.

- **💾 Smart Audio Caching & Offline Storage**
  - Automatic intelligent stream caching for instant, zero-buffering replays.
  - Automated 24-hour cleanup for temporary stream caches to protect your storage.
  - Permanent offline library: download songs directly to your system storage for forever offline listening.

- **📻 Discovery & Smart Mixes**
  - **Weekly Featured Mixes**: Curated tracks refreshed automatically.
  - **Smart Radio**: Instant playlist generation seeded from your favorite tracks.
  - **Listening Insights**: Track listening history, frequent artists, and top played tracks.

- **👤 Personalized Profile & Avatars**
  - Curated collection of avatar styles and custom photo upload support.
  - Rotational poetic music quotes on your home feed with every app launch.

- **🖥️ Native Desktop Integration**
  - Dedicated Electron desktop application featuring frameless window styling.
  - Native window title bar controls and offline filesystem access.

---

## 🎨 UI & Aesthetic Design

Audixel is built on modern visual design principles:

| Element | Description |
| :--- | :--- |
| **Theme Adaptivity** | True dual-theme support. Dark mode features deep `#121214` obsidian tones, while Light mode delivers a crisp, elevated card interface. |
| **Glassmorphism** | Layered backdrop blurs (`backdrop-blur-md`, `backdrop-blur-2xl`) create depth across floating cards and playback panels. |
| **Active Accent** | Iconic electric pink/red (`#FF2D55`) signature accent for active buttons, sliders, and playback highlights. |
| **Micro-Interactions** | Button press scaling (`btn-press`), smooth card hovers, and animated vinyl disc indicators. |

---

## 🏗️ Architecture

Audixel is designed as a modern distributed audio client with decoupled components:

```
audixel/
├── frontend/       # React 18, TypeScript, Tailwind CSS, Vite, Electron Desktop
├── backend/        # FastAPI, Python 3.11+, SQLAlchemy Async, SQLite/PostgreSQL
└── mobile/         # React Native, Expo (iOS & Android)
```

### Technology Stack

- **Frontend & Desktop App**:
  - **Framework**: React 18, TypeScript, Vite
  - **Desktop Shell**: Electron (Frameless Window, IPC Streaming Protocol)
  - **Styling**: Tailwind CSS, CSS Custom Properties, Vanilla CSS animations
  - **State Management**: Zustand (Player, Library, Theme, Auth, Toast Stores)
  - **Data Fetching & Cache**: TanStack Query v5
  - **Icons & Motion**: Lucide React, Framer Motion

- **Backend Core**:
  - **Framework**: FastAPI (Async Python 3.11+)
  - **Database & ORM**: SQLAlchemy 2.0 Async, SQLite (PostgreSQL compatible)
  - **Audio Pipeline**: Stream processing, multi-format conversion, caching engine

---

## 🚀 Quick Start

### Prerequisites

- **Node.js**: v18.0.0 or later
- **Python**: v3.11 or later
- **FFmpeg**: Configured in system `PATH`
  - Windows: `winget install Gyan.FFmpeg`
  - macOS: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`

---

### 1. Launch Backend Service

```bash
cd backend

# Create and activate virtual environment
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Setup environment configuration
copy .env.example .env   # On macOS/Linux use: cp .env.example .env

# Run FastAPI server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Base: `http://localhost:8000`
- Interactive API Docs: `http://localhost:8000/docs`

---

### 2. Launch Audixel Desktop / Web App

```bash
cd frontend

# Install dependencies
npm install

# Run Desktop Electron development environment
npm run dev
```

- Web Client URL: `http://localhost:5173`
- The Vite development server automatically launches the Electron desktop shell with hot-reloading enabled.

---

### 3. Launch Mobile Client (Optional)

```bash
cd mobile

npm install
copy .env.example .env   # On macOS/Linux use: cp .env.example .env

# Launch Expo
npx expo start
```

Press `a` for Android Emulator or `i` for iOS Simulator.

---

## 🛠️ Configuration & Storage

### Storage Directories (Desktop)
- **Permanent Downloads**: Saved to your user's system `Music/ProjectSong` folder.
- **Stream Cache**: Automatically maintained under the application's secure data directory (`StreamCache/`). Files older than 24 hours are safely cleaned up.

### Environment Variables (`backend/.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | `sqlite+aiosqlite:///./musichub.db` | Primary database connection string |
| `DOWNLOADS_DIR` | `./downloads` | Server-side download storage directory |
| `MAX_CONCURRENT_DOWNLOADS` | `3` | Maximum concurrent background audio conversions |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | Authorized client origins |

---

## 📡 API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/signup` | Register user account |
| `POST` | `/api/v1/auth/login` | Authenticate and obtain JWT access token |
| `GET` | `/api/v1/search?q=<query>` | Query tracks, artists, and albums |
| `POST` | `/api/v1/download` | Queue track for offline download |
| `GET` | `/api/v1/download/{id}/status` | Check audio download and conversion status |
| `GET` | `/api/v1/download/{id}/stream` | Real-time Server-Sent Events (SSE) download progress |
| `GET` | `/api/v1/download/{id}/file` | High-fidelity audio file delivery |
| `GET` | `/api/v1/playlists` | Manage custom playlists and collections |
| `GET` | `/api/v1/favorites` | Retrieve user favorites |

---

## 🤝 Contributing

Contributions, feedback, and feature suggestions are welcome!
1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/NewFeature`).
3. Commit your Changes (`git commit -m 'Add NewFeature'`).
4. Push to the Branch (`git push origin feature/NewFeature`).
5. Open a Pull Request.

---

## 📄 License

Audixel is distributed under the **MIT License**. See `LICENSE` for details.

Developed with ❤️ by **Aniket Pandey**.

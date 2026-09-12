# MusicHub

MusicHub is a self-hosted music search, streaming, and download application with a FastAPI backend, a React web frontend, and a React Native mobile app.

## Project Structure

```
musichub/
├── backend/    # FastAPI, yt-dlp, SQLAlchemy, SQLite/PostgreSQL
├── frontend/   # React 18, TypeScript, Vite, Tailwind CSS
└── mobile/     # React Native, Expo (iOS & Android)
```

---

## Prerequisites

- **Python**: 3.11+
- **Node.js**: 18+
- **FFmpeg**: Required on your system `PATH` for MP3 conversion.
  - Windows: `winget install ffmpeg`
  - macOS: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`

---

## Quick Start

### 1. Backend API

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
# Linux/macOS
source venv/bin/activate

# Install dependencies and set up environment
pip install -r requirements.txt
copy .env.example .env   # Windows (use `cp .env.example .env` on Linux/macOS)

# Run the server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`.  
Swagger docs are available at `http://localhost:8000/docs`.

### 2. Web Frontend

```bash
cd frontend

npm install
npm run dev
```

App runs at `http://localhost:5173`. Requests to `/api` are automatically proxied to the backend at `http://localhost:8000`.

### 3. Mobile App (Expo)

```bash
cd mobile

npm install
copy .env.example .env   # Windows (use `cp .env.example .env` on Linux/macOS)
```

To run on an emulator or simulator:
```bash
npx expo start
```
Press `a` for Android or `i` for iOS.

To run on a physical phone via **Expo Go**:
1. Find your machine's local IP address (`ipconfig` on Windows or `ifconfig` / `ip addr` on macOS/Linux).
2. Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LOCAL_IP>:8000
   ```
3. Update `CORS_ORIGINS` in `backend/.env` to include your device or set it to `["*"]`.
4. Run `npx expo start` and scan the QR code using Expo Go.

---

## Configuration & Notes

- **Database**: Uses SQLite (`backend/musichub.db`) by default. To use PostgreSQL, install `asyncpg` (`pip install asyncpg`) and update `DATABASE_URL` in `backend/.env`:
  ```env
  DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/musichub
  ```
- **Optional Services**: Docker Compose is available in `backend/` to run Redis and PostgreSQL:
  ```bash
  cd backend && docker-compose up -d
  ```

---

## Key API Endpoints

- `POST /api/v1/auth/signup` - Register a new user
- `POST /api/v1/auth/login` - Authenticate and receive a JWT token
- `GET /api/v1/search?q=<query>` - Search YouTube for tracks
- `POST /api/v1/download` - Queue a track download (MP3/M4A)
- `GET /api/v1/download/{id}/status` - Polling status for active downloads
- `GET /api/v1/download/{id}/stream` - Live SSE progress updates
- `GET /api/v1/download/{id}/file` - Download/stream audio file
- `GET /api/v1/playlists` & `/favorites` - User library management



Developed by Aniket Pandey

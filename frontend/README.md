# MusicHub Frontend

React + TypeScript + Vite client for the MusicHub API.

## Stack

- **React 18** + **TypeScript** (strict)
- **Vite** — build tool with HMR
- **Tailwind CSS** — utility-first styling
- **Framer Motion** — purposeful animations
- **TanStack Query** — server state + caching
- **Zustand** — client UI state (downloads, modals)
- **React Router v6** — SPA routing
- **Axios** — HTTP client

## Setup

```powershell
npm install
npm run dev
```

App runs at: http://localhost:5173  
API proxy: `/api` → `http://localhost:8000` (configured in `vite.config.ts`)

> The backend must be running before the frontend can search or download.

## Folder Structure

```
src/
├── api/
│   ├── client.ts      Axios instance with error normalization
│   ├── search.ts      searchYouTube()
│   ├── download.ts    startDownload(), getDownloadStatus(), cancelDownload()
│   └── history.ts     getDownloadHistory(), getSearchHistory(), clear*()
├── components/
│   ├── Layout.tsx       Sidebar + main area shell
│   ├── SearchBar.tsx    Debounced input (400ms), clear button
│   ├── SongCard.tsx     Result row with thumbnail, meta, download button
│   ├── SearchResults.tsx  Results list with skeleton loading
│   ├── DownloadModal.tsx  Format picker (MP3/M4A) + start button
│   ├── DownloadQueue.tsx  Floating bottom-right active downloads
│   ├── RecentSearches.tsx Chip list of past searches
│   ├── HistoryList.tsx    Download history table
│   └── EmptyState.tsx   Reusable empty/error state
├── pages/
│   ├── Home.tsx         Search page
│   └── History.tsx      Download history page
├── stores/
│   ├── downloadStore.ts  Active downloads map, modal state, polling
│   └── searchStore.ts    Current search query
├── types/
│   └── index.ts         All shared TypeScript types
└── utils/
    └── format.ts        formatDuration, formatViews, formatFileSize, etc.
```

## API Contract

All requests go through `/api/v1` (proxied to backend in dev).

The frontend never accesses YouTube directly — everything goes through the backend REST API. This means the same backend can serve Android, iOS, Windows, and macOS clients without modification.

## State Management

- **TanStack Query** — search results, history (server state, auto-refetch)
- **Zustand** — active download queue, modal open state, selected song

## Build for production

```powershell
npm run build
```

Output in `dist/`. Can be served by any static file host, or by the FastAPI backend via `StaticFiles` mount.

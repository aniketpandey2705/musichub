# Audixel Frontend & Desktop Client

The official desktop and web client for **Audixel** — an open-source, high-fidelity music streaming and offline player with a fluid, modern user interface inspired by cutting-edge design concepts across the web.

---

## 🎨 UI & Design Architecture

Audixel's frontend is crafted for visual excellence, responsiveness, and fluid interaction:

- **Adaptive Lighting**:
  - **Dark Mode**: Minimalist, deep obsidian (`#121214`) surfaces with high-contrast text and subtle glowing accents.
  - **Light Mode**: Crisp, elevated card surfaces (`#F2F2F7` base with `#FFFFFF` elevated cards).
- **Glassmorphic Layout**:
  - Translucent side navigation with subtle border definition.
  - Floating persistent bottom player bar with real-time audio progress bar, volume controls, and track thumbnail.
- **Dynamic Micro-Interactions**:
  - Interactive header quotes rotating per session and click.
  - Button press feedback (`btn-press`) and smooth scaling card hover effects.
  - Full synchronized lyrics drawer with live stanza highlighting.

---

## 🛠️ Tech Stack

- **Framework**: React 18 + TypeScript (Strict Mode)
- **Desktop Shell**: Electron with native title bar overlay and local media protocol
- **Bundler**: Vite (lightning-fast HMR)
- **Styling**: Tailwind CSS + Custom CSS Theme Tokens
- **State Management**:
  - **Zustand**: Player state, active track, audio queue, theme, auth, library density
  - **TanStack Query v5**: Server caching, search queries, recommendations, playback history
- **Animations & Icons**: Lucide React & Framer Motion
- **Networking**: Axios instance with normalized error interceptors

---

## 📂 Project Structure

```
src/
├── api/             # API client services (search, library, history, system)
├── assets/          # Static assets and graphics
├── components/      # Reusable UI components
│   ├── Layout.tsx          # Main application shell & sidebar
│   ├── FloatingCard.tsx    # Elevated featured & mix cards
│   ├── ProfileButton.tsx   # Header avatar and settings shortcut
│   ├── SongCard.tsx        # Track row with duration & download triggers
│   ├── SongRow.tsx         # Compact list item for library & playlists
│   ├── FullScreenPlayer.tsx# Expanded player view with synced lyrics
│   ├── MiniPlayer.tsx      # Persistent bottom playback bar
│   └── ConfirmDialog.tsx   # Reusable confirmation dialog
├── pages/           # Application views
│   ├── Home.tsx            # Curated feed, smart radio, and quick recommendations
│   ├── Search.tsx          # Real-time search with instant suggestions
│   ├── Library.tsx         # User saved tracks, albums, and offline collection
│   ├── Playlists.tsx       # Custom playlist manager
│   ├── Settings.tsx        # Profile customization, audio format, and cache controls
│   └── Auth.tsx            # Login and account registration
├── stores/          # Zustand global state stores
│   ├── playerStore.ts      # Audio playback, queue, loop, shuffle, and lyrics
│   ├── themeStore.ts       # Theme switching (dark / light)
│   ├── authStore.ts        # User credentials and session state
│   ├── libraryStore.ts     # Format preferences and density settings
│   └── toastStore.ts       # Global notification toasts
├── types/           # TypeScript data interfaces & types
└── utils/           # Helper utilities (formatters, image proxy, audio cache)
```

---

## 🚀 Running Locally

```bash
# Install dependencies
npm install

# Run Vite dev server with Electron desktop integration
npm run dev
```

App runs at: `http://localhost:5173` with automatic API proxy to `http://localhost:8000`.

---

## 📦 Production Build

```bash
# Build web production bundle
npm run build

# Package Electron desktop executable
npm run build:electron
```

---

## 📄 License

Distributed under the MIT License. Part of the **Audixel** project.

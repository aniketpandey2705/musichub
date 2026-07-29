# MusicHub Mobile

React Native app (Expo managed workflow) for the MusicHub project.  
Talks to the same FastAPI backend as the web app — no separate backend needed.

---

## Prerequisites

- Node 18+
- Expo Go installed on your Android or iOS device (or Android Emulator / iOS Simulator)
- The MusicHub backend running (`cd backend && uvicorn app.main:app --reload`)

---

## Quick start (simulator / emulator)

```bash
cd mobile
npm install
npx expo start
# Then press 'a' for Android emulator or 'i' for iOS simulator
```

The default API URL (`http://localhost:8000`) works on simulators because they share the host machine's network.

---

## Testing on a real physical device with Expo Go

Expo Go on a real Android or iOS device **cannot reach `localhost`** — that address resolves to the device itself, not your computer.

### Step-by-step

1. **Find your machine's LAN IP address**
   - **Windows**: open Command Prompt → `ipconfig` → look for *IPv4 Address* under your active network adapter (usually starts with `192.168.x.x` or `10.x.x.x`)
   - **macOS/Linux**: `ifconfig | grep "inet "` or `ip addr show`

2. **Set the API URL in `mobile/.env`**
   ```
   EXPO_PUBLIC_API_BASE_URL=http://192.168.1.42:8000
   ```
   Replace `192.168.1.42` with your actual IP. Keep the port (`8000`) the same.

3. **Allow the port through your firewall** (Windows Defender Firewall may block inbound connections on port 8000 by default)

4. **Update CORS in `backend/.env`** to allow requests from the Expo Go app:
   ```
   CORS_ORIGINS=["http://localhost:5173","http://localhost:3000","http://192.168.1.42:19006"]
   ```
   Or more permissively for development:
   ```
   CORS_ORIGINS=["*"]
   ```

5. **Start the backend**, binding to all interfaces:
   ```bash
   cd backend
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

6. **Start Expo**:
   ```bash
   cd mobile
   npx expo start
   ```

7. **Scan the QR code** with Expo Go on your device.

---

## Folder structure

```
mobile/
├── App.tsx                  ← Root: providers, AudioPlayerBridge, Navigation
├── app.json                 ← Expo config
├── .env                     ← Local env (gitignored) — set EXPO_PUBLIC_API_BASE_URL
├── .env.example             ← Template for the above
├── src/
│   ├── api/                 ← Axios wrappers for every backend endpoint
│   │   ├── auth.ts
│   │   ├── client.ts        ← Base axios client with Bearer token injection
│   │   ├── download.ts
│   │   ├── favorites.ts
│   │   ├── history.ts
│   │   ├── player.ts
│   │   ├── playlists.ts
│   │   └── search.ts
│   ├── components/          ← Shared UI components
│   │   ├── AudioPlayerBridge.tsx  ← Connects expo-audio to playerStore
│   │   ├── Button.tsx
│   │   ├── EmptyState.tsx
│   │   ├── IconButton.tsx
│   │   ├── MiniPlayer.tsx         ← Persistent bottom player bar
│   │   ├── SkeletonRow.tsx
│   │   ├── SongRow.tsx            ← Universal song row with contextual menu
│   │   ├── Text.tsx
│   │   ├── Thumbnail.tsx
│   │   └── ToastContainer.tsx
│   ├── constants/
│   │   └── theme.ts         ← Design tokens (colors, spacing, typography)
│   ├── hooks/
│   │   ├── useFavorites.ts
│   │   └── usePlaylists.ts
│   ├── navigation/
│   │   └── index.tsx        ← Bottom tabs + stack navigators + full player modal
│   ├── screens/
│   │   ├── DownloadsScreen.tsx
│   │   ├── FavoritesScreen.tsx
│   │   ├── FullPlayerScreen.tsx   ← Immersive player with artwork, queue view
│   │   ├── HistoryScreen.tsx
│   │   ├── HomeScreen.tsx
│   │   ├── LibraryScreen.tsx
│   │   ├── LoginScreen.tsx
│   │   ├── PlaylistDetailScreen.tsx
│   │   ├── PlaylistListScreen.tsx
│   │   ├── SearchScreen.tsx
│   │   ├── SettingsScreen.tsx
│   │   └── SignupScreen.tsx
│   ├── stores/
│   │   ├── authStore.ts     ← Auth state — saves/loads JWT from expo-secure-store
│   │   ├── downloadStore.ts ← Active downloads with progress polling
│   │   ├── playerStore.ts   ← Queue, playback, volume — persisted via AsyncStorage
│   │   └── toastStore.ts    ← In-app notifications
│   ├── types/
│   │   └── index.ts         ← Shared TypeScript types (mirrors web app)
│   └── utils/
│       ├── format.ts        ← Duration, file size, time-ago formatters
│       └── secureStore.ts   ← expo-secure-store token helpers
```

---

## Backend auth change

The backend (`backend/app/api/auth.py` and `deps.py`) was updated to:

1. **Return the JWT in the response body** on `/auth/login` and `/auth/signup` (`token` field) — previously it was only set as an httpOnly cookie.
2. **Accept `Authorization: Bearer <token>`** on all authenticated endpoints — the mobile app sends this header instead of relying on cookies.

The web app's existing cookie-based flow is **completely unchanged** — both mechanisms are active simultaneously.

---

## Known limitations (Expo Go)

| Feature | Status |
|---|---|
| In-app audio playback | ✅ Fully working |
| Background audio (audio continues when app is minimized) | ⚠️ Limited in Expo Go — requires custom dev client |
| Lock-screen media controls | ⚠️ Not available in Expo Go — requires custom dev client |
| Download progress via SSE | ℹ️ Uses HTTP polling instead (EventSource not available in RN) |
| Drag-to-reorder queue | ℹ️ Not implemented — requires `react-native-draggable-flatlist` (Expo Go compatible, can be added) |
| File access in system file manager | ℹ️ Files saved to app-sandboxed storage only (iOS/Android sandbox restriction) |

---

## Adding to the repo .gitignore

The repo root `.gitignore` should include:

```
mobile/node_modules/
mobile/.env
mobile/.expo/
```

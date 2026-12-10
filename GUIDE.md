# Audixel v1.0 — User Guide

Welcome to **Audixel**, your high-fidelity desktop music streaming & offline player. Here is a quick guide to moving around the app and using every feature.

---

## 1. App Navigation

| Page | Route | What You Can Do |
| --- | --- | --- |
| **Home** | `/` | Daily greeting, Featured Mix, Top Listening, Recent Plays, Liked Songs preview, and Quick Search. |
| **Search** | `/search` | Search YouTube Music for songs, artists, and albums with instant filters. |
| **Library** | `/library` | Central hub for Playlists, Top Artists, Liked Songs, and Downloads. |
| **Liked Songs** | `/favorites` | Cover collage of saved tracks with **Play All**, **Shuffle**, and instant title/artist filtering. |
| **Playlists** | `/playlists` | Create custom playlists, pin favorites to the sidebar, and reorder or play tracks. |
| **Downloads** | `/downloads` | Monitor active `MP3` / `M4A` downloads and play offline tracks anytime. |
| **History** | `/history` | View and replay your listening history. |
| **Profile & Settings** | `/settings` | Edit your Profile Card, choose a signature song, view listening stats, and export a Shareable Card PNG. |
| **App Guide** | `/guide` | Interactive in-app walkthrough and quick-jump cards. |

---

## 2. Core Features

### Right-Click Liquid Glass Song Menu
Right-click any song card or row anywhere in the app to open the floating Liquid Glass menu:
- **Play next** — Inserts the track right after the currently playing song.
- **Add to queue** — Appends the track to your upcoming queue.
- **Like / Unlike** — Instantly saves or removes the track from Liked Songs.
- **Download** — Hover to pick `MP3 (320 kbps)` or `M4A (AAC)` and start downloading immediately.
- **Add to playlist** — Hover to toggle existing playlists or create a new playlist inline.

### Floating Minimize Popup (Desktop)
When you minimize the main Audixel window:
- A compact **Windows Acrylic** pill appears at the top-center of your screen with artwork, `Title • Artist`, playback controls, and animated bottom waves.
- **Drag** anywhere on the pill to move it across your desktop.
- **Click the artwork or title** to expand it into the full mini-player card with clear dimmed artwork, live scrubber, and like button.
- **Click anywhere on the expanded card** (outside buttons/scrubber) to collapse it back to the pill, or click the top-right **Expand** icon to restore the main Audixel window.

### Profile Card & Shareable PNG
In **Settings (`/settings`)**:
- Upload your avatar, set your **Display name**, `@username`, and **Bio** (synced via `PATCH /auth/me/profile`).
- Choose a **Profile Song** from your Liked Songs, Top Played, or live Search.
- View your real listening stats (**Listen time in minutes**, **Liked songs**, **Playlists**, **Songs played**, and **Top Artists**).
- Click **Share** to generate a flowing, song-themed card that you can **Copy** or **Download as PNG**.

---

## 3. Shortcuts & Gestures
- `E` — Toggle **Experience Mode** (inside Full Player).
- `L` — Toggle synced **Lyrics** (inside Full Player).
- `Ctrl + K` or `/` — Jump straight to **Search** from anywhere.
- `Space` — Play / Pause the active track.
- `N` / `P` — Play **Next** / **Previous** track.
- `←` / `→` — Seek backward / forward 5 seconds.
- `↑` / `↓` — Adjust volume up / down 5%.
- **Scroll up** on the bottom MiniPlayer bar — Open the **Full Player**.
- **Right-click** any song — Open the **Liquid Glass** quick-action menu.
- `Esc` — Close Full Player, modals, queue drawer, or context menus.

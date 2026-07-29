import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DownloadFormat, SearchResult } from '@/types'

export type Density = 'comfortable' | 'compact'

export interface Playlist {
  id: string
  name: string
  tracks: SearchResult[]
}

interface LibraryStore {
  favorites: SearchResult[]
  playlists: Playlist[]
  defaultFormat: DownloadFormat
  density: Density
  toggleFavorite: (track: SearchResult) => void
  isFavorite: (videoId: string) => boolean
  createPlaylist: (name: string) => void
  deletePlaylist: (id: string) => void
  addToPlaylist: (id: string, track: SearchResult) => void
  removeFromPlaylist: (id: string, videoId: string) => void
  reorderPlaylist: (id: string, from: number, to: number) => void
  setDefaultFormat: (format: DownloadFormat) => void
  setDensity: (density: Density) => void
  clearHistoryRequestedAt: number | null
  requestClearHistory: () => void
}

export const useLibraryStore = create<LibraryStore>()(
  persist(
    (set, get) => ({
      favorites: [],
      playlists: [],
      defaultFormat: 'mp3',
      density: 'compact',
      clearHistoryRequestedAt: null,

      toggleFavorite: (track) => {
        set((s) => ({
          favorites: s.favorites.some((item) => item.video_id === track.video_id)
            ? s.favorites.filter((item) => item.video_id !== track.video_id)
            : [track, ...s.favorites],
        }))
      },
      isFavorite: (videoId) => get().favorites.some((track) => track.video_id === videoId),
      createPlaylist: (name) => {
        const trimmed = name.trim()
        if (!trimmed) return
        set((s) => ({ playlists: [{ id: crypto.randomUUID(), name: trimmed, tracks: [] }, ...s.playlists] }))
      },
      deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((playlist) => playlist.id !== id) })),
      addToPlaylist: (id, track) => {
        set((s) => ({
          playlists: s.playlists.map((playlist) =>
            playlist.id === id && !playlist.tracks.some((item) => item.video_id === track.video_id)
              ? { ...playlist, tracks: [...playlist.tracks, track] }
              : playlist
          ),
        }))
      },
      removeFromPlaylist: (id, videoId) => {
        set((s) => ({
          playlists: s.playlists.map((playlist) =>
            playlist.id === id
              ? { ...playlist, tracks: playlist.tracks.filter((track) => track.video_id !== videoId) }
              : playlist
          ),
        }))
      },
      reorderPlaylist: (id, from, to) => {
        set((s) => ({
          playlists: s.playlists.map((playlist) => {
            if (playlist.id !== id || from === to) return playlist
            const tracks = [...playlist.tracks]
            if (from < 0 || to < 0 || from >= tracks.length || to >= tracks.length) return playlist
            const [item] = tracks.splice(from, 1)
            tracks.splice(to, 0, item)
            return { ...playlist, tracks }
          }),
        }))
      },
      setDefaultFormat: (format) => set({ defaultFormat: format }),
      setDensity: (density) => set({ density }),
      requestClearHistory: () => set({ clearHistoryRequestedAt: Date.now() }),
    }),
    { name: 'musichub-library' }
  )
)

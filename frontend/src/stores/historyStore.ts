import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { HistoryItem, SearchResult } from '@/types'

interface HistoryStore {
  playHistory: HistoryItem[]
  searchHistory: string[]
  downloadHistory: HistoryItem[]
  
  addPlay: (song: SearchResult) => void
  clearPlayHistory: () => void
  
  addSearch: (query: string) => void
  clearSearchHistory: () => void
  
  addDownload: (song: SearchResult) => void
  clearDownloadHistory: () => void
}

export const useHistoryStore = create<HistoryStore>()(
  persist(
    (set) => ({
      playHistory: [],
      searchHistory: [],
      downloadHistory: [],

      addPlay: (song) => {
        set((state) => {
          // Remove duplicates
          const filtered = state.playHistory.filter((item) => item.video_id !== song.video_id)
          const newItem: HistoryItem = {
            id: crypto.randomUUID(),
            user_id: 0,
            video_id: song.video_id,
            title: song.title,
            channel: song.channel,
            thumbnail_url: song.thumbnail_url,
            duration: song.duration,
            played_at: new Date().toISOString()
          }
          return { playHistory: [newItem, ...filtered].slice(0, 100) } // Keep last 100
        })
      },
      clearPlayHistory: () => set({ playHistory: [] }),

      addSearch: (query) => {
        set((state) => {
          const filtered = state.searchHistory.filter((item) => item.toLowerCase() !== query.toLowerCase())
          return { searchHistory: [query, ...filtered].slice(0, 50) } // Keep last 50
        })
      },
      clearSearchHistory: () => set({ searchHistory: [] }),

      addDownload: (song) => {
        set((state) => {
          const filtered = state.downloadHistory.filter((item) => item.video_id !== song.video_id)
          const newItem: HistoryItem = {
            id: crypto.randomUUID(),
            user_id: 0,
            video_id: song.video_id,
            title: song.title,
            channel: song.channel,
            thumbnail_url: song.thumbnail_url,
            duration: song.duration,
            played_at: new Date().toISOString()
          }
          return { downloadHistory: [newItem, ...filtered].slice(0, 100) }
        })
      },
      clearDownloadHistory: () => set({ downloadHistory: [] }),
    }),
    { name: 'musichub-history' }
  )
)

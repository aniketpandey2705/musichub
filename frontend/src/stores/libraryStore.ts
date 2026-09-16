import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DownloadFormat, SearchResult } from '@/types'

export type Density = 'comfortable' | 'compact'

interface LibraryStore {
  defaultFormat: DownloadFormat
  density: Density
  setDefaultFormat: (format: DownloadFormat) => void
  setDensity: (density: Density) => void
  clearHistoryRequestedAt: number | null
  requestClearHistory: () => void
}

export const useLibraryStore = create<LibraryStore>()(
  persist(
    (set, get) => ({
      defaultFormat: 'mp3',
      density: 'compact',
      clearHistoryRequestedAt: null,
      setDefaultFormat: (format) => set({ defaultFormat: format }),
      setDensity: (density) => set({ density }),
      requestClearHistory: () => set({ clearHistoryRequestedAt: Date.now() }),
    }),
    { name: 'musichub-library' }
  )
)

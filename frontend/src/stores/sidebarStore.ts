import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SidebarStore {
  /** Set of playlist IDs the user has pinned to the sidebar */
  pinnedPlaylistIds: string[]
  /** Toggle a playlist's sidebar visibility */
  togglePlaylist: (id: string) => void
  /** Pin a playlist */
  pinPlaylist: (id: string) => void
  /** Unpin a playlist */
  unpinPlaylist: (id: string) => void
  /** Check if pinned */
  isPinned: (id: string) => boolean
}

export const useSidebarStore = create<SidebarStore>()(
  persist(
    (set, get) => ({
      pinnedPlaylistIds: [],
      togglePlaylist: (id) =>
        set((s) => ({
          pinnedPlaylistIds: s.pinnedPlaylistIds.includes(id)
            ? s.pinnedPlaylistIds.filter((pid) => pid !== id)
            : [...s.pinnedPlaylistIds, id],
        })),
      pinPlaylist: (id) =>
        set((s) => ({
          pinnedPlaylistIds: s.pinnedPlaylistIds.includes(id)
            ? s.pinnedPlaylistIds
            : [...s.pinnedPlaylistIds, id],
        })),
      unpinPlaylist: (id) =>
        set((s) => ({
          pinnedPlaylistIds: s.pinnedPlaylistIds.filter((pid) => pid !== id),
        })),
      isPinned: (id) => get().pinnedPlaylistIds.includes(id),
    }),
    { name: 'musichub-sidebar' }
  )
)

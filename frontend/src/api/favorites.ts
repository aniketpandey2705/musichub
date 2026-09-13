import type { SearchResult } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'

export const favoritesApi = {
  async getFavorites(): Promise<SearchResult[]> {
    return useLibraryStore.getState().favorites
  },
  
  async addFavorite(track: SearchResult): Promise<void> {
    const store = useLibraryStore.getState()
    if (!store.isFavorite(track.video_id)) {
      store.toggleFavorite(track)
    }
  },
  
  async removeFavorite(videoId: string): Promise<void> {
    const store = useLibraryStore.getState()
    if (store.isFavorite(videoId)) {
      // Create a dummy track since toggleFavorite needs a track object with video_id
      store.toggleFavorite({ video_id: videoId } as any)
    }
  }
}

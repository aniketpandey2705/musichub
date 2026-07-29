import { apiClient } from './client'
import type { SearchResult } from '@/types'

export const favoritesApi = {
  async getFavorites(): Promise<SearchResult[]> {
    const { data } = await apiClient.get<SearchResult[]>('/favorites')
    return data
  },
  
  async addFavorite(track: SearchResult): Promise<void> {
    await apiClient.post('/favorites', track)
  },
  
  async removeFavorite(videoId: string): Promise<void> {
    await apiClient.delete(`/favorites/${videoId}`)
  }
}

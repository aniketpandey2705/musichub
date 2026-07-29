import { apiClient } from './client'
import type { FavoriteItem } from '../types'

export const favoritesApi = {
  list: () =>
    apiClient.get<FavoriteItem[]>('/favorites').then((r) => r.data),

  add: (song: { video_id: string; title: string; channel: string; thumbnail_url: string; duration: number }) =>
    apiClient.post('/favorites', song).then((r) => r.data),

  remove: (video_id: string) =>
    apiClient.delete(`/favorites/${video_id}`).then((r) => r.data),
}

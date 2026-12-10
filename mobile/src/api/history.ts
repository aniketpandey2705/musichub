import { apiClient } from './client'
import type { HistoryItem, PlayHistoryItem } from '../types'

export const historyApi = {
  getDownloads: (limit = 50, offset = 0) =>
    apiClient
      .get<HistoryItem[]>('/history/downloads', { params: { limit, offset } })
      .then((r) => r.data),

  clearDownloads: () =>
    apiClient.delete('/history/downloads').then((r) => r.data),

  getSearches: (limit = 10) =>
    apiClient
      .get<string[]>('/history/searches', { params: { limit } })
      .then((r) => r.data),

  clearSearches: () =>
    apiClient.delete('/history/searches').then((r) => r.data),

  getPlays: (limit = 50, offset = 0) =>
    apiClient
      .get<PlayHistoryItem[]>('/history/plays', { params: { limit, offset } })
      .then((r) => r.data),

  clearPlays: () =>
    apiClient.delete('/history/plays').then((r) => r.data),

  getTopListening: (limit = 10) =>
    apiClient.get('/history/top', { params: { limit } }).then((r) => r.data),

  getTopArtists: (limit = 10) =>
    apiClient.get('/history/top-artists', { params: { limit } }).then((r) => r.data),

  getArtistThumbnail: (artistName: string) =>
    apiClient
      .get<{ thumbnail_url: string | null }>(`/history/artist-thumbnail/${encodeURIComponent(artistName)}`)
      .then((r) => r.data),
}

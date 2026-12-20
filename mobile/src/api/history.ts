import { apiClient } from './client'

export const historyApi = {
  getPlays: (limit = 20) =>
    apiClient.get<any[]>('/history/plays', { params: { limit } }).then((r) => r.data),
  clearPlays: () => apiClient.delete('/history/plays').then((r) => r.data),
  getTopListening: (limit = 20) =>
    apiClient.get<any[]>('/history/top', { params: { limit } }).then((r) => r.data),
  getTopArtists: (limit = 20) =>
    apiClient.get<any[]>('/history/top-artists', { params: { limit } }).then((r) => r.data),
  getSearches: (limit = 10) =>
    apiClient.get<any[]>('/history/searches', { params: { limit } }).then((r) => r.data),
  clearSearches: () => apiClient.delete('/history/searches').then((r) => r.data),
}

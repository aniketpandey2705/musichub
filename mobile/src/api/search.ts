import { apiClient } from './client'
import type { SearchResponse } from '../types'

export interface SearchFilters {
  limit?: number
  duration?: 'short' | 'medium' | 'long' | null
  upload_date?: 'hour' | 'today' | 'week' | 'month' | 'year' | null
  sort?: 'relevance' | 'views' | 'date'
}

export const searchApi = {
  search: (q: string, filters: SearchFilters = {}) =>
    apiClient
      .get<SearchResponse>('/search', {
        params: {
          q,
          limit: filters.limit ?? 20,
          ...(filters.duration ? { duration: filters.duration } : {}),
          ...(filters.upload_date ? { upload_date: filters.upload_date } : {}),
          sort: filters.sort ?? 'relevance',
        },
      })
      .then((r) => r.data),
  getFeaturedMix: () =>
    apiClient
      .get<{ title: string; subtitle: string; tracks: any[] }>('/search/featured-mix')
      .then((r) => r.data),
  recommend: (video_id: string, limit = 15) =>
    apiClient
      .get('/search/recommend', { params: { video_id, limit } })
      .then((r) => r.data),
}


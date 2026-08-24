import { apiClient } from './client'
import type { SearchResponse } from '@/types'

export interface SearchFilters {
  duration?: 'short' | 'medium' | 'long' | ''
  uploadDate?: 'hour' | 'today' | 'week' | 'month' | 'year' | ''
  sort?: 'relevance' | 'views' | 'date'
}

export async function searchYouTube(
  query: string,
  limit = 20,
  filters: SearchFilters = {}
): Promise<SearchResponse> {
  const { data } = await apiClient.get<SearchResponse>('/search', {
    params: {
      q: query,
      limit,
      duration: filters.duration || undefined,
      upload_date: filters.uploadDate || undefined,
      sort: filters.sort || 'relevance',
    },
  })
  return data
}

export async function getFeaturedMix(): Promise<{ title: string; subtitle: string; tracks: any[] }> {
  const { data } = await apiClient.get<{ title: string; subtitle: string; tracks: any[] }>('/search/featured-mix')
  return data
}

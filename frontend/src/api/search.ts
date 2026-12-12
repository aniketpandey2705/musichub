import { apiClient } from './client'
import type {
  AlbumDetailResponse,
  AlbumSearchResult,
  ArtistDetailResponse,
  ChartsResponse,
  MusicSearchResponse,
  SearchCategory,
  SearchResponse,
} from '@/types'

export interface SearchFilters {
  duration?: 'short' | 'medium' | 'long' | ''
  uploadDate?: 'hour' | 'today' | 'week' | 'month' | 'year' | ''
  sort?: 'relevance' | 'views' | 'date'
}

const CACHE_PREFIX = 'search_cache_'
const CACHE_TTL = 1000 * 60 * 60 * 24 * 7 // 7 days

export async function searchYouTube(
  query: string,
  limit = 20,
  filters: SearchFilters = {}
): Promise<SearchResponse> {
  const cacheKey = `${CACHE_PREFIX}${query}_${limit}_${filters.duration || ''}_${filters.uploadDate || ''}_${filters.sort || 'relevance'}`
  
  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) {
      const { data, timestamp } = JSON.parse(cached)
      if (Date.now() - timestamp < CACHE_TTL) {
        return data
      }
    }
  } catch (e) {
    // Ignore parse errors
  }

  const { data } = await apiClient.get<SearchResponse>('/search', {
    params: {
      q: query,
      limit,
      duration: filters.duration || undefined,
      upload_date: filters.uploadDate || undefined,
      sort: filters.sort || 'relevance',
    },
  })

  try {
    localStorage.setItem(cacheKey, JSON.stringify({ data, timestamp: Date.now() }))
  } catch (e) {
    // Ignore quota exceeded errors
  }

  return data
}

export async function getFeaturedMix(): Promise<{ title: string; subtitle: string; tracks: any[] }> {
  const { data } = await apiClient.get<{ title: string; subtitle: string; tracks: any[] }>('/search/featured-mix')
  return data
}

export async function getRecommendations(videoId: string, limit = 20): Promise<{ tracks: any[] }> {
  const { data } = await apiClient.get<{ tracks: any[] }>('/search/recommend', {
    params: { video_id: videoId, limit }
  })
  return data
}

export async function getMultiSeedRecommendations(
  videoIds: string[],
  artists: string[] = [],
  trackLimit = 15,
  albumLimit = 10,
): Promise<{ tracks: any[]; albums: AlbumSearchResult[] }> {
  const { data } = await apiClient.post<{ tracks: any[]; albums: AlbumSearchResult[] }>(
    '/search/recommend-multi',
    {
      video_ids: videoIds.slice(0, 20),
      artists: artists.slice(0, 20),
      track_limit: trackLimit,
      album_limit: albumLimit,
    },
  )
  return data
}

export async function searchMusic(
  query: string,
  type: SearchCategory = 'all',
  limit = 15,
  duration?: SearchFilters['duration'],
): Promise<MusicSearchResponse> {
  const { data } = await apiClient.get<MusicSearchResponse>('/search/music', {
    params: {
      q: query,
      type,
      limit,
      duration: duration || undefined,
    },
  })
  return data
}

export async function getSearchSuggestions(query: string): Promise<string[]> {
  const { data } = await apiClient.get<string[]>('/search/suggestions', {
    params: { q: query },
  })
  return data
}

export async function getArtistDetails(channelId: string, name?: string): Promise<ArtistDetailResponse> {
  const { data } = await apiClient.get<ArtistDetailResponse>(
    `/search/artist/${encodeURIComponent(channelId)}`,
    { params: name ? { name } : undefined },
  )
  return data
}

export async function getAlbumDetails(browseId: string): Promise<AlbumDetailResponse> {
  const { data } = await apiClient.get<AlbumDetailResponse>(`/search/album/${encodeURIComponent(browseId)}`)
  return data
}

export async function getTopCharts(country = 'ZZ'): Promise<ChartsResponse> {
  const { data } = await apiClient.get<ChartsResponse>('/search/charts', {
    params: { country },
  })
  return data
}

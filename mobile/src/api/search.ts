import { apiClient } from './client'
import type {
  AlbumDetailResponse,
  AlbumSearchResult,
  ArtistDetailResponse,
  ChartsResponse,
  MusicSearchResponse,
  SearchCategory,
} from '../types'

export const searchApi = {
  searchMusic: (
    q: string,
    type: SearchCategory = 'all',
    limit = 15,
    duration?: 'short' | 'medium' | 'long' | null,
  ) =>
    apiClient
      .get<MusicSearchResponse>('/search/music', {
        params: { q, type, limit, ...(duration ? { duration } : {}) },
      })
      .then((r) => r.data),
  getCharts: (country = 'ZZ') =>
    apiClient.get<ChartsResponse>('/search/charts', { params: { country } }).then((r) => r.data),
  getArtist: (channelId: string, name?: string) =>
    apiClient
      .get<ArtistDetailResponse>(`/search/artist/${encodeURIComponent(channelId)}`, {
        params: name ? { name } : undefined,
      })
      .then((r) => r.data),
  getAlbum: (browseId: string) =>
    apiClient.get<AlbumDetailResponse>(`/search/album/${encodeURIComponent(browseId)}`).then((r) => r.data),
  getFeaturedMix: () =>
    apiClient.get<{ title: string; subtitle: string; tracks: any[] }>('/search/featured-mix').then((r) => r.data),
  recommend: (video_id: string, limit = 20) =>
    apiClient.get<{ tracks: any[] }>('/search/recommend', { params: { video_id, limit } }).then((r) => r.data),
  recommendMulti: (video_ids: string[], artists: string[] = [], track_limit = 12, album_limit = 10) =>
    apiClient
      .post<{ tracks: any[]; albums: AlbumSearchResult[] }>('/search/recommend-multi', {
        video_ids: video_ids.slice(0, 20),
        artists: artists.slice(0, 20),
        track_limit,
        album_limit,
      })
      .then((r) => r.data),
}

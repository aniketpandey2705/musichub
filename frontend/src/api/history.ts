import { apiClient } from './client'
import type { HistoryItem } from '@/types'

export async function getDownloadHistory(
  limit = 50,
  offset = 0
): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<HistoryItem[]>('/history/downloads', {
    params: { limit, offset }
  })
  return data
}

export async function clearDownloadHistory(): Promise<void> {
  await apiClient.delete('/history/downloads')
}

export async function getSearchHistory(limit = 10): Promise<string[]> {
  const { data } = await apiClient.get<string[]>('/history/searches', {
    params: { limit }
  })
  return data
}

export async function clearSearchHistory(): Promise<void> {
  await apiClient.delete('/history/searches')
}

export async function getPlayHistory(limit = 20, offset = 0): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<any[]>('/history/plays', {
    params: { limit, offset }
  })
  return data.map((item) => ({
    ...item,
    created_at: item.played_at,
    status: 'done',
    format: 'stream'
  }))
}

export async function clearPlayHistory(): Promise<void> {
  await apiClient.delete('/history/plays')
}

export async function getTopListening(limit = 20): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<any[]>('/history/top', {
    params: { limit }
  })
  return data.map((item) => ({
    ...item,
    created_at: item.played_at || new Date().toISOString(),
    status: 'done',
    format: 'stream'
  }))
}

export interface TopArtist {
  artist: string
  play_count: number
  thumbnail_url: string
}

export async function getTopArtists(limit = 10): Promise<TopArtist[]> {
  const { data } = await apiClient.get<TopArtist[]>('/history/top-artists', {
    params: { limit }
  })
  return data
}

export async function getArtistThumbnail(artistName: string): Promise<string | null> {
  try {
    const { data } = await apiClient.get<{url: string | null}>(`/history/artist-thumbnail/${encodeURIComponent(artistName)}`)
    return data.url
  } catch (error) {
    return null
  }
}

export interface WrappedTrack {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  play_count: number
  listened_seconds: number
  listened_minutes: number
  share_percent: number
}

export interface WrappedArtist {
  artist: string
  play_count: number
  listened_seconds: number
  listened_minutes: number
  thumbnail_url: string | null
  share_percent: number
}

export interface WrappedHighlight {
  track_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  timestamp: number
  timestamp_label: string
  created_at: string | null
}

export interface WrappedStats {
  period: 'month' | 'year' | 'all'
  value: string
  label: string
  total_plays: number
  qualified_plays: number
  total_skips: number
  total_seconds: number
  total_minutes: number
  total_hours: number
  unique_tracks: number
  unique_artists: number
  active_days: number
  longest_streak_days: number
  discovery_ratio: number
  skip_rate: number
  top_tracks: WrappedTrack[]
  top_artists: WrappedArtist[]
  hourly_activity: number[]
  peak_hour: number
  peak_weekday: string
  clock_persona: { title: string; tagline: string }
  listening_persona: { title: string; tagline: string }
  obsession: {
    video_id: string
    title: string
    channel: string
    thumbnail_url: string
    day: string
    count: number
  } | null
  first_track: {
    video_id: string
    title: string
    channel: string
    thumbnail_url: string
    played_at: string | null
  } | null
  context_breakdown: Record<string, number>
  top_search: { query: string; count: number } | null
  favorite_highlight: WrappedHighlight | null
  highlights: WrappedHighlight[]
  total_highlights: number
}

export async function getWrapped(
  period: 'month' | 'year' | 'all' = 'month',
  value?: string,
): Promise<WrappedStats> {
  const { data } = await apiClient.get<WrappedStats>('/history/wrapped', {
    params: value ? { period, value } : { period },
  })
  return data
}

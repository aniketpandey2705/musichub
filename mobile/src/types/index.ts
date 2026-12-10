// ─── Shared data types — mirrors frontend/src/types/index.ts ───────────────

export interface SearchResult {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number       // seconds
  view_count: number | null
  published_date: string | null
  url: string
}

export interface SearchResponse {
  results: SearchResult[]
  query: string
  total: number
}

export type DownloadFormat = 'mp3' | 'm4a'

export type DownloadStatus =
  | 'pending'
  | 'downloading'
  | 'converting'
  | 'done'
  | 'error'
  | 'cancelled'

export interface Download {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  format: DownloadFormat
  status: DownloadStatus
  progress: number
  speed: string | null
  eta: number | null
  file_size: number | null
  error_message: string | null
  created_at: string
  completed_at: string | null
}

export interface DownloadRequest {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  format: DownloadFormat
}

export interface HistoryItem {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  format: DownloadFormat
  file_size: number | null
  status: DownloadStatus
  created_at: string
  completed_at: string | null
}

export interface PlayHistoryItem {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  played_at: string
}

export interface Playlist {
  id: string
  title: string
  song_count: number
  created_at: string
  songs?: PlaylistSong[]
}

export interface PlaylistSong {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  position: number
}

export interface FavoriteItem {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  created_at: string
}

export interface User {
  id: string
  email: string
  name?: string | null
  username?: string | null
  bio?: string | null
}

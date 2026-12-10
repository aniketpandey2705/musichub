export interface TrackPalette {
  primary: string
  secondary: string
  tertiary?: string | null
  quaternary?: string | null
}

export interface SearchResult {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number // seconds
  view_count: number | null
  published_date: string | null
  url: string
  palette?: TrackPalette | null
}

export interface SearchResponse {
  results: SearchResult[]
  query: string
  total: number
}

export type SearchCategory = 'all' | 'songs' | 'artists' | 'albums'

export interface ArtistSearchResult {
  browse_id: string
  name: string
  subscribers?: string | null
  rank?: string | null
  trend?: string | null
  thumbnail_url: string
}

export interface AlbumSearchResult {
  browse_id: string
  title: string
  artist: string
  year?: string | null
  type: string
  thumbnail_url: string
}

export interface MusicSearchResponse {
  query: string
  songs: SearchResult[]
  artists: ArtistSearchResult[]
  albums: AlbumSearchResult[]
}

export interface ArtistDetailResponse {
  channel_id: string
  name: string
  description?: string | null
  subscribers?: string | null
  views?: string | null
  thumbnail_url: string
  songs: SearchResult[]
  albums: AlbumSearchResult[]
  singles: AlbumSearchResult[]
}

export interface AlbumDetailResponse {
  browse_id: string
  title: string
  type: string
  artist: string
  year?: string | null
  track_count: number
  duration?: string | null
  thumbnail_url: string
  tracks: SearchResult[]
}

export interface ChartsResponse {
  country: string
  songs: SearchResult[]
  artists: ArtistSearchResult[]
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

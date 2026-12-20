export type SearchCategory = 'all' | 'songs' | 'artists' | 'albums'

export interface SearchResult {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  view_count?: number | null
  published_date?: string | null
  url?: string
}

export interface ArtistSearchResult {
  browse_id: string
  name: string
  subscribers: string | null
  thumbnail_url: string
  rank?: number | null
}

export interface AlbumSearchResult {
  browse_id: string
  title: string
  artist: string
  year: string | null
  type: string
  thumbnail_url: string
}

export interface MusicSearchResponse {
  query: string
  category: SearchCategory
  songs: SearchResult[]
  artists: ArtistSearchResult[]
  albums: AlbumSearchResult[]
}

export interface ArtistDetailResponse {
  browse_id: string
  name: string
  description: string | null
  subscribers: string | null
  views: string | null
  thumbnail_url: string
  top_songs: SearchResult[]
  albums: AlbumSearchResult[]
  singles: AlbumSearchResult[]
}

export interface AlbumDetailResponse {
  browse_id: string
  title: string
  artist: string
  year: string | null
  description: string | null
  thumbnail_url: string
  track_count: number
  tracks: SearchResult[]
}

export interface ChartsResponse {
  country: string
  songs: SearchResult[]
  artists: ArtistSearchResult[]
}

export interface PlaylistSong {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  position?: number
}

export interface Playlist {
  id: string
  title: string
  song_count?: number
  songs: PlaylistSong[]
}

export interface Favorite {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

export interface User {
  id: string
  email: string
  name?: string
  username?: string
  bio?: string
  avatar_url?: string
}

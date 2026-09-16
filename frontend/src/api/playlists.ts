import { apiClient } from './client'

export interface PlaylistSong {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

export interface Playlist {
  id: string
  title: string
  songs: PlaylistSong[]
}

export async function createPlaylist(title: string): Promise<Playlist> {
  const { data } = await apiClient.post<Playlist>('/playlists', { title })
  return data
}

export async function getPlaylists(): Promise<Playlist[]> {
  const { data } = await apiClient.get<Playlist[]>('/playlists')
  return data
}

export async function getPlaylist(id: string): Promise<Playlist> {
  const { data } = await apiClient.get<Playlist>(`/playlists/${id}`)
  return data
}

export async function updatePlaylist(id: string, title: string): Promise<Playlist> {
  const { data } = await apiClient.put<Playlist>(`/playlists/${id}`, { title })
  return data
}

export async function deletePlaylist(id: string): Promise<void> {
  await apiClient.delete(`/playlists/${id}`)
}

export async function addSongToPlaylist(playlistId: string, song: Omit<PlaylistSong, 'id'>): Promise<PlaylistSong> {
  const { data } = await apiClient.post<PlaylistSong>(`/playlists/${playlistId}/songs`, song)
  return data
}

export async function removeSongFromPlaylist(playlistId: string, songId: string): Promise<void> {
  await apiClient.delete(`/playlists/${playlistId}/songs/${songId}`)
}

export async function reorderPlaylistSongs(playlistId: string, songIds: string[]): Promise<void> {
  await apiClient.put(`/playlists/${playlistId}/songs/reorder`, { song_ids: songIds })
}

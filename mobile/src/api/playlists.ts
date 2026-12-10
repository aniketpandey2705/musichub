import { apiClient } from './client'
import type { Playlist, PlaylistSong } from '../types'

export const playlistsApi = {
  list: () =>
    apiClient.get<Playlist[]>('/playlists').then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Playlist>(`/playlists/${id}`).then((r) => r.data),

  create: (title: string) =>
    apiClient.post<Playlist>('/playlists', { title }).then((r) => r.data),

  update: (id: string, title: string) =>
    apiClient.put<Playlist>(`/playlists/${id}`, { title }).then((r) => r.data),

  delete: (id: string) =>
    apiClient.delete(`/playlists/${id}`).then((r) => r.data),

  addSong: (
    playlistId: string,
    song: { video_id: string; title: string; channel: string; thumbnail_url: string; duration: number }
  ) =>
    apiClient.post(`/playlists/${playlistId}/songs`, song).then((r) => r.data),

  removeSong: (playlistId: string, songId: string) =>
    apiClient.delete(`/playlists/${playlistId}/songs/${songId}`).then((r) => r.data),

  reorder: (playlistId: string, song_ids: string[]) =>
    apiClient
      .put(`/playlists/${playlistId}/songs/reorder`, { song_ids })
      .then((r) => r.data),

  importPlaylist: (url: string) =>
    apiClient.post('/playlists/import', { url }).then((r) => r.data),
}

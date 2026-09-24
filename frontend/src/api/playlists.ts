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

export type ImportEvent =
  | { type: 'status'; message: string }
  | { type: 'info'; title: string; total: number }
  | { type: 'searching'; index: number; total: number; title: string; artist: string }
  | { type: 'match'; index: number; total: number; title: string; artist: string; status: 'ok' | 'not_found' }
  | { type: 'skip'; index: number; total: number; reason: string }
  | { type: 'saving'; message: string }
  | { type: 'done'; title: string; tracks: any[]; matched: number; total: number }
  | { type: 'complete'; playlist_id: string; title: string; matched: number }
  | { type: 'error'; message: string }

export async function importPlaylist(
  url: string,
  onEvent: (event: ImportEvent) => void
): Promise<void> {
  // We need to make a raw fetch to handle SSE streaming
  const baseUrl = apiClient.defaults.baseURL || ''
  const token = document.cookie
    .split('; ')
    .find(row => row.startsWith('session_token='))
    ?.split('=')[1]

  const response = await fetch(`${baseUrl}/playlists/import`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
    body: JSON.stringify({ url }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({ detail: 'Import failed' }))
    throw new Error(err.detail || 'Import failed')
  }

  const reader = response.body?.getReader()
  if (!reader) throw new Error('No response body')

  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const event = JSON.parse(line.slice(6))
          onEvent(event)
        } catch {
          // skip malformed
        }
      }
    }
  }
}

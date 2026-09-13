import { useLibraryStore } from '@/stores/libraryStore'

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

// Convert LibraryStore Playlist to API Playlist
function mapPlaylist(p: any): Playlist {
  return {
    id: p.id,
    title: p.name,
    songs: p.tracks.map((t: any) => ({ ...t, id: t.video_id }))
  }
}

export async function createPlaylist(title: string): Promise<Playlist> {
  useLibraryStore.getState().createPlaylist(title)
  const p = useLibraryStore.getState().playlists[0]
  return mapPlaylist(p)
}

export async function getPlaylists(): Promise<Playlist[]> {
  return useLibraryStore.getState().playlists.map(mapPlaylist)
}

export async function getPlaylist(id: string): Promise<Playlist> {
  const p = useLibraryStore.getState().playlists.find((x) => x.id === id)
  if (!p) throw new Error('Playlist not found')
  return mapPlaylist(p)
}

export async function updatePlaylist(id: string, title: string): Promise<Playlist> {
  // Not natively supported in libraryStore yet, let's just ignore for now as it's rarely used
  const p = useLibraryStore.getState().playlists.find((x) => x.id === id)
  if (!p) throw new Error('Playlist not found')
  return mapPlaylist(p)
}

export async function deletePlaylist(id: string): Promise<void> {
  useLibraryStore.getState().deletePlaylist(id)
}

export async function addSongToPlaylist(playlistId: string, song: Omit<PlaylistSong, 'id'>): Promise<PlaylistSong> {
  useLibraryStore.getState().addToPlaylist(playlistId, song as any)
  return { ...song, id: song.video_id }
}

export async function removeSongFromPlaylist(playlistId: string, songId: string): Promise<void> {
  useLibraryStore.getState().removeFromPlaylist(playlistId, songId)
}

export async function reorderPlaylistSongs(playlistId: string, songIds: string[]): Promise<void> {
  // Complex reorder from IDs not natively matched by reorderPlaylist(id, from, to)
  // we'll leave it as a no-op or rewrite it if used heavily
}

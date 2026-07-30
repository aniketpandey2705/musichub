import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { playlistsApi } from '../api/playlists'
import { useAuthStore } from '../stores/authStore'
import type { Playlist } from '../types'

export function usePlaylists() {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)

  const { data: playlists = [], isLoading, error } = useQuery({
    queryKey: ['playlists'],
    queryFn: playlistsApi.list,
    enabled: !!user,
    staleTime: 30_000,
  })

  const createMutation = useMutation({
    mutationFn: (title: string) => playlistsApi.create(title),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => playlistsApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  })

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      playlistsApi.update(id, title),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  })

  const addSong = (
    playlistId: string,
    song: { video_id: string; title: string; channel: string; thumbnail_url: string; duration: number }
  ) => playlistsApi.addSong(playlistId, { ...song, duration: Math.round(song.duration) })

  return {
    playlists: playlists as Playlist[],
    isLoading,
    error,
    createPlaylist: createMutation.mutateAsync,
    deletePlaylist: deleteMutation.mutateAsync,
    renamePlaylist: renameMutation.mutateAsync,
    addSong,
  }
}

export function usePlaylist(id: string) {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: ['playlist', id],
    queryFn: () => playlistsApi.get(id),
    enabled: !!user && !!id,
    staleTime: 30_000,
  })
}

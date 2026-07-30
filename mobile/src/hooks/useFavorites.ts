import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { favoritesApi } from '../api/favorites'
import { useAuthStore } from '../stores/authStore'

export function useFavoritesList() {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: !!user,
    staleTime: 30_000,
  })
}

export function useFavorites(
  video_id: string,
  song?: { title: string; channel: string; thumbnail_url: string; duration: number }
) {
  const queryClient = useQueryClient()
  const { data: favorites = [] } = useFavoritesList()
  const isFavorited = favorites.some((f) => f.video_id === video_id)

  const addMutation = useMutation({
    mutationFn: () =>
      favoritesApi.add({
        video_id,
        ...song!,
        duration: Math.round(song!.duration),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  })

  const removeMutation = useMutation({
    mutationFn: () => favoritesApi.remove(video_id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  })

  const toggleFavorite = () =>
    isFavorited ? removeMutation.mutateAsync() : addMutation.mutateAsync()

  return { isFavorited, toggleFavorite }
}

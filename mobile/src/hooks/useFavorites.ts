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
        duration: Math.round(song?.duration || 0),
      }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] })
      const previousFavorites = queryClient.getQueryData(['favorites']) || []
      const newFav = {
        id: `temp-${Date.now()}`,
        video_id,
        title: song?.title || '',
        channel: song?.channel || '',
        thumbnail_url: song?.thumbnail_url || '',
        duration: song?.duration || 0,
      }
      queryClient.setQueryData(['favorites'], (old: any[] = []) => [newFav, ...old])
      return { previousFavorites }
    },
    onError: (_err, _variables, context) => {
      if (context?.previousFavorites) {
        queryClient.setQueryData(['favorites'], context.previousFavorites)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] })
    },
  })

  const removeMutation = useMutation({
    mutationFn: () => favoritesApi.remove(video_id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] })
      const previousFavorites = queryClient.getQueryData(['favorites']) || []
      queryClient.setQueryData(['favorites'], (old: any[] = []) =>
        old.filter((f) => f.video_id !== video_id)
      )
      return { previousFavorites }
    },
    onError: (_err, _variables, context) => {
      if (context?.previousFavorites) {
        queryClient.setQueryData(['favorites'], context.previousFavorites)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] })
    },
  })

  const toggleFavorite = () => {
    if (isFavorited) {
      removeMutation.mutate()
    } else {
      addMutation.mutate()
    }
  }

  return { isFavorited, toggleFavorite }
}

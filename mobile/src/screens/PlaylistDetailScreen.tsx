import React from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Colors, Spacing, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT } from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { usePlaylist } from '../hooks/usePlaylists'
import { playlistsApi } from '../api/playlists'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { PlaylistSong } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistDetail'>

export function PlaylistDetailScreen({ route, navigation }: Props) {
  const { playlistId, title } = route.params as { playlistId: string; title: string }
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const { data: playlist, isLoading } = usePlaylist(playlistId)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const pushToast = useToastStore((s) => s.pushToast)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  const removeMutation = useMutation({
    mutationFn: (songId: string) => playlistsApi.removeSong(playlistId, songId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] })
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
    },
  })

  const handleRemoveSong = (song: PlaylistSong) => {
    Alert.alert('Remove song', `Remove "${song.title}" from this playlist?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeMutation.mutateAsync(song.id)
            pushToast('info', 'Song removed')
          } catch (e: any) {
            pushToast('error', e.message)
          }
        },
      },
    ])
  }

  const handlePlayAll = () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    songs.forEach((s, i) => {
      if (i === 0) {
        playTrack(s)
      } else {
        usePlayerStore.getState().addToQueue(s)
      }
    })
  }

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)}
      </View>
    )
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text size="xl" weight="bold" numberOfLines={1}>{title}</Text>
          <Text variant="tertiary" size="xs">
            {playlist?.songs?.length ?? 0} songs
          </Text>
        </View>
        {(playlist?.songs?.length ?? 0) > 0 && (
          <TouchableOpacity style={styles.playAllBtn} onPress={handlePlayAll}>
            <MaterialIcons name="play-arrow" size={20} color={Colors.accentInk} />
            <Text size="sm" weight="semibold" style={{ color: Colors.accentInk }}>Play all</Text>
          </TouchableOpacity>
        )}
      </View>

      {!playlist?.songs || playlist.songs.length === 0 ? (
        <EmptyState
          icon="playlist-add"
          title="Playlist is empty"
          subtitle="Add songs from search or any song menu"
        />
      ) : (
        <FlatList
          data={playlist.songs}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <View style={styles.songRow}>
              <View style={{ flex: 1 }}>
                <SongRow
                  song={item}
                  isCurrent={currentTrack?.video_id === item.video_id}
                  onPress={() => playTrack(item)}
                />
              </View>
              <TouchableOpacity
                onPress={() => handleRemoveSong(item)}
                style={styles.removeBtn}
                hitSlop={8}
              >
                <MaterialIcons name="remove-circle-outline" size={20} color={Colors.textTertiary} />
              </TouchableOpacity>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.xs + 2,
    borderRadius: 20,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeBtn: {
    paddingHorizontal: Spacing.sm,
  },
})

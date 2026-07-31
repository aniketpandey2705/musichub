import React from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Colors, Spacing, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, Radii, BorderWidths, Shadows } from '../constants/theme'
import { Text } from '../components/Text'
import { Button } from '../components/Button'
import { NeoIconButton } from '../components/NeoIconButton'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { usePlaylist } from '../hooks/usePlaylists'
import { playlistsApi } from '../api/playlists'
import { usePlayerStore } from '../stores/playerStore'
import { useDownloadStore } from '../stores/downloadStore'
import { useToastStore } from '../stores/toastStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { PlaylistSong } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistDetail'>

export function PlaylistDetailScreen({ route, navigation }: Props) {
  const { playlistId, title } = route.params as { playlistId: string; title: string }
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const { data: playlist, isLoading } = usePlaylist(playlistId)
  const { playTrack, queue, currentIndex, toggleShuffle, shuffle, clearQueue } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const pushToast = useToastStore((s) => s.pushToast)
  const startDownload = useDownloadStore(s => s.startDownload)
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
    clearQueue()
    if (shuffle) toggleShuffle() // Ensure shuffle is off
    songs.forEach((s, i) => {
      if (i === 0) {
        playTrack(s)
      } else {
        usePlayerStore.getState().addToQueue(s)
      }
    })
  }

  const handleShuffleAll = () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    clearQueue()
    if (!shuffle) toggleShuffle() // Ensure shuffle is on
    songs.forEach((s, i) => {
      if (i === 0) {
        playTrack(s)
      } else {
        usePlayerStore.getState().addToQueue(s)
      }
    })
  }

  const handleDownloadAll = async () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    try {
      pushToast('info', `Downloading ${songs.length} songs...`)
      await Promise.allSettled(
        songs.map(song => startDownload({ ...song, format: 'mp3' }))
      )
    } catch (e) {
      console.error(e)
    }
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
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text size="xl" weight="bold" numberOfLines={1}>{title}</Text>
          <Text variant="tertiary" size="xs">
            {playlist?.songs?.length ?? 0} songs
          </Text>
        </View>
        {(playlist?.songs?.length ?? 0) > 0 && (
          <View style={styles.actionRow}>
            <Button label="Play" onPress={handlePlayAll} />
            <NeoIconButton icon="shuffle" onPress={handleShuffleAll} size={40} iconSize={20} />
            <NeoIconButton icon="download" onPress={handleDownloadAll} size={40} iconSize={20} />
          </View>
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
                  onRemove={() => handleRemoveSong(item)}
                />
              </View>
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
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeBtn: {
    paddingHorizontal: Spacing.sm,
  },
})

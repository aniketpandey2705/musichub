import React, { useState } from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Colors,
  Spacing,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
} from '../constants/theme'
import { Text } from '../components/Text'
import { Button } from '../components/Button'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { usePlaylist, usePlaylists } from '../hooks/usePlaylists'
import { playlistsApi } from '../api/playlists'
import { usePlayerStore } from '../stores/playerStore'
import { useDownloadStore } from '../stores/downloadStore'
import { useToastStore } from '../stores/toastStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { PlaylistSong } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistDetail'>

/**
 * GET /playlists/{id}
 * DELETE /playlists/{id}/songs/{song_id}
 * PUT/DELETE /playlists/{id}
 */
export function PlaylistDetailScreen({ route, navigation }: Props) {
  const { playlistId, title } = route.params as { playlistId: string; title: string }
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const { data: playlist, isLoading } = usePlaylist(playlistId)
  const { deletePlaylist } = usePlaylists()
  const { playTrack, queue, currentIndex, toggleShuffle, shuffle, clearQueue } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const pushToast = useToastStore((s) => s.pushToast)
  const startDownload = useDownloadStore((s) => s.startDownload)
  const bottomPad =
    TAB_BAR_HEIGHT +
    (currentTrack ? MINI_PLAYER_HEIGHT + MINI_PLAYER_MARGIN : 0) +
    insets.bottom

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const removeMutation = useMutation({
    mutationFn: (songId: string) => playlistsApi.removeSong(playlistId, songId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] })
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
    },
  })

  const handleRemoveSong = (song: PlaylistSong) => {
    setRemovingId(song.id)
  }

  const confirmRemoveSong = async () => {
    if (!removingId) return
    try {
      await removeMutation.mutateAsync(removingId)
      pushToast('info', 'Song removed')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to remove song'
      pushToast('error', msg)
    }
    setRemovingId(null)
  }

  const handleDeletePlaylist = async () => {
    try {
      await deletePlaylist(playlistId)
      pushToast('success', 'Playlist deleted')
      navigation.goBack()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to delete playlist'
      pushToast('error', msg)
    }
    setShowDeleteConfirm(false)
  }

  const handlePlayAll = () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    clearQueue()
    if (shuffle) toggleShuffle()
    songs.forEach((s, i) => {
      if (i === 0) playTrack(s)
      else usePlayerStore.getState().addToQueue(s)
    })
  }

  const handleShuffleAll = () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    clearQueue()
    if (!shuffle) toggleShuffle()
    songs.forEach((s, i) => {
      if (i === 0) playTrack(s)
      else usePlayerStore.getState().addToQueue(s)
    })
  }

  const handleDownloadAll = async () => {
    const songs = playlist?.songs ?? []
    if (songs.length === 0) return
    try {
      pushToast('info', `Queueing ${songs.length} downloads…`)
      await Promise.allSettled(songs.map((song) => startDownload({ ...song, format: 'mp3' })))
    } catch (e) {
      console.error(e)
    }
  }

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </View>
    )
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.textSecondary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text size="xl" weight="bold" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="tertiary" size="xs">
            {playlist?.songs?.length ?? 0} songs
          </Text>
        </View>
        <TouchableOpacity onPress={() => setShowDeleteConfirm(true)} hitSlop={8}>
          <MaterialIcons name="delete-outline" size={22} color={Colors.textTertiary} />
        </TouchableOpacity>
      </View>

      {/* Action buttons */}
      {(playlist?.songs?.length ?? 0) > 0 && (
        <View style={styles.actionRow}>
          <Button label="Play" onPress={handlePlayAll} style={styles.playBtn} />
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleShuffleAll}
            hitSlop={8}
          >
            <MaterialIcons name="shuffle" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleDownloadAll}
            hitSlop={8}
          >
            <MaterialIcons name="download" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      {!playlist?.songs || playlist.songs.length === 0 ? (
        <EmptyState
          icon="playlist-add"
          title="Playlist is empty"
          subtitle='Add songs via "..." on any track'
        />
      ) : (
        <FlatList
          data={playlist.songs}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <SongRow
              song={item}
              isCurrent={currentTrack?.video_id === item.video_id}
              onPress={() => playTrack(item)}
              onRemove={() => handleRemoveSong(item)}
            />
          )}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      )}

      {/* Confirm delete playlist */}
      <ConfirmDialog
        visible={showDeleteConfirm}
        title="Delete playlist"
        message={`Delete "${title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeletePlaylist}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Confirm remove song */}
      <ConfirmDialog
        visible={!!removingId}
        title="Remove song"
        message="Remove this song from the playlist?"
        confirmLabel="Remove"
        destructive
        onConfirm={confirmRemoveSong}
        onCancel={() => setRemovingId(null)}
      />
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
    marginBottom: Spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  playBtn: { flex: 1 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
})

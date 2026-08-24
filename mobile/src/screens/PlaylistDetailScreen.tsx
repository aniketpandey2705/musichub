import React, { useState, useEffect } from 'react'
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import {
  Colors,
  Spacing,
  Radii,
  Fonts,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  Shadows,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TopNotchFade } from '../components/TopNotchFade'
import { usePlaylist, usePlaylists } from '../hooks/usePlaylists'
import { playlistsApi } from '../api/playlists'
import { usePlayerStore } from '../stores/playerStore'
import { useDownloadStore } from '../stores/downloadStore'
import { useToastStore } from '../stores/toastStore'
import { formatDuration } from '../utils/format'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { PlaylistSong } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistDetail'>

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
    insets.bottom +
    20

  const [songs, setSongs] = useState<PlaylistSong[]>([])
  const [isReordering, setIsReordering] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    if (playlist?.songs) {
      setSongs(playlist.songs)
    }
  }, [playlist?.songs])

  const removeMutation = useMutation({
    mutationFn: (songId: string) => playlistsApi.removeSong(playlistId, songId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] })
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
    },
  })

  const confirmRemoveSong = async () => {
    if (!removingId) return
    try {
      await removeMutation.mutateAsync(removingId)
      setSongs((prev) => prev.filter((s) => s.id !== removingId))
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
    if (songs.length === 0) return
    clearQueue()
    if (shuffle) toggleShuffle()
    songs.forEach((s, i) => {
      if (i === 0) playTrack(s)
      else usePlayerStore.getState().addToQueue(s)
    })
  }

  const handleShuffleAll = () => {
    if (songs.length === 0) return
    clearQueue()
    if (!shuffle) toggleShuffle()
    songs.forEach((s, i) => {
      if (i === 0) playTrack(s)
      else usePlayerStore.getState().addToQueue(s)
    })
    pushToast('info', 'Shuffling playlist')
  }

  const handleDownloadAll = async () => {
    if (songs.length === 0) return
    try {
      pushToast('info', `Queueing ${songs.length} downloads…`)
      await Promise.allSettled(songs.map((song) => startDownload({ ...song, format: 'mp3' })))
    } catch (e) {
      console.error(e)
    }
  }

  const syncReorder = async (updatedSongs: PlaylistSong[]) => {
    try {
      const songIds = updatedSongs.map((s) => s.id)
      await playlistsApi.reorder(playlistId, songIds)
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] })
    } catch (e) {
      console.error('Reorder error:', e)
      pushToast('error', 'Failed to save song order')
    }
  }

  const moveSongUp = (index: number) => {
    if (index <= 0) return
    const updated = [...songs]
    const temp = updated[index - 1]
    updated[index - 1] = updated[index]
    updated[index] = temp
    setSongs(updated)
    syncReorder(updated)
  }

  const moveSongDown = (index: number) => {
    if (index >= songs.length - 1) return
    const updated = [...songs]
    const temp = updated[index + 1]
    updated[index + 1] = updated[index]
    updated[index] = temp
    setSongs(updated)
    syncReorder(updated)
  }

  const totalDurationSec = songs.reduce((acc, s) => acc + (s.duration || 0), 0)
  const heroThumb = songs[0]?.thumbnail_url

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <TopNotchFade />
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </View>
    )
  }

  return (
    <View style={styles.root}>
      <TopNotchFade />

      {/* Hero Header Backing Blur */}
      {heroThumb && (
        <View style={StyleSheet.absoluteFillObject}>
          <Image source={{ uri: heroThumb }} style={StyleSheet.absoluteFill} blurRadius={35} />
          <LinearGradient
            colors={['rgba(0,0,0,0.30)', 'rgba(0,0,0,0.70)', '#000000']}
            locations={[0, 0.5, 1.0]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}

      {/* Top Header Bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.xs }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.headerBtn}
        >
          <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <Text weight="bold" style={styles.topBarTitle} numberOfLines={1}>
          {title}
        </Text>

        <TouchableOpacity
          onPress={() => setShowDeleteConfirm(true)}
          hitSlop={10}
          style={styles.headerBtn}
        >
          <MaterialIcons name="delete-outline" size={22} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPad }}
      >
        {/* Playlist Hero Info Card */}
        <View style={styles.heroCard}>
          <View style={styles.coverFrame}>
            {heroThumb ? (
              <Image source={{ uri: heroThumb }} style={styles.coverImage} contentFit="cover" />
            ) : (
              <View style={styles.placeholderCover}>
                <MaterialIcons name="music-note" size={54} color={Colors.accent} />
              </View>
            )}
          </View>

          <Text weight="black" style={styles.playlistTitleText} numberOfLines={2}>
            {title}
          </Text>

          <Text style={styles.playlistMetaText}>
            {songs.length} {songs.length === 1 ? 'track' : 'tracks'} • {formatDuration(totalDurationSec)}
          </Text>

          {/* Action Row */}
          {songs.length > 0 && (
            <View style={styles.heroActionsRow}>
              {/* Primary Play Button */}
              <TouchableOpacity onPress={handlePlayAll} style={styles.playAllLimeBtn}>
                <MaterialIcons name="play-arrow" size={26} color="#0D0D12" />
                <Text weight="extrabold" style={styles.playAllBtnText}>Play All</Text>
              </TouchableOpacity>

              {/* Shuffle Button */}
              <TouchableOpacity
                onPress={handleShuffleAll}
                style={[styles.glassCircleActionBtn, shuffle && styles.activeAccentBtn]}
              >
                <MaterialIcons
                  name="shuffle"
                  size={22}
                  color={shuffle ? Colors.accentInk : '#FFFFFF'}
                />
              </TouchableOpacity>

              {/* Download Button */}
              <TouchableOpacity onPress={handleDownloadAll} style={styles.glassCircleActionBtn}>
                <MaterialIcons name="file-download" size={22} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Reorder Mode Button */}
              <TouchableOpacity
                onPress={() => {
                  setIsReordering((prev) => !prev)
                  pushToast('info', !isReordering ? 'Reorder mode ON — use arrows to slide songs' : 'Reorder mode OFF')
                }}
                style={[styles.glassCircleActionBtn, isReordering && styles.activeAccentBtn]}
              >
                <MaterialIcons
                  name="swap-vert"
                  size={24}
                  color={isReordering ? Colors.accentInk : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Songs List */}
        {songs.length === 0 ? (
          <EmptyState
            icon="playlist-add"
            title="Playlist is empty"
            subtitle='Add songs via "+" on any player or track menu'
          />
        ) : (
          <View style={styles.songsListContainer}>
            {songs.map((item, index) => (
              <View key={item.id} style={styles.songRowWrapper}>
                <View style={{ flex: 1 }}>
                  <SongRow
                    song={item}
                    isCurrent={currentTrack?.video_id === item.video_id}
                    onPress={() => playTrack(item)}
                    onRemove={() => setRemovingId(item.id)}
                  />
                </View>

                {/* Reorder Hold & Slide Controls */}
                {isReordering && (
                  <View style={styles.reorderControlsGroup}>
                    <TouchableOpacity
                      onPress={() => moveSongUp(index)}
                      disabled={index === 0}
                      style={[styles.reorderArrowBtn, index === 0 && { opacity: 0.25 }]}
                      hitSlop={8}
                    >
                      <MaterialIcons name="keyboard-arrow-up" size={22} color="#FFFFFF" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => moveSongDown(index)}
                      disabled={index === songs.length - 1}
                      style={[styles.reorderArrowBtn, index === songs.length - 1 && { opacity: 0.25 }]}
                      hitSlop={8}
                    >
                      <MaterialIcons name="keyboard-arrow-down" size={22} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.dragHandleGrip}>
                      <MaterialIcons name="drag-handle" size={20} color="rgba(255,255,255,0.6)" />
                    </View>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Confirm Delete Playlist */}
      <ConfirmDialog
        visible={showDeleteConfirm}
        title="Delete Playlist"
        message={`Are you sure you want to delete "${title}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeletePlaylist}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Confirm Remove Song */}
      <ConfirmDialog
        visible={!!removingId}
        title="Remove Song"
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
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: 10,
    zIndex: 10,
  },
  topBarTitle: {
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 12,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroCard: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: 16,
    paddingBottom: 24,
  },
  coverFrame: {
    width: 140,
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    ...Shadows.card,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  placeholderCover: {
    flex: 1,
    backgroundColor: '#161622',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistTitleText: {
    fontSize: 22,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  playlistMetaText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 20,
  },

  heroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playAllLimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    paddingHorizontal: 20,
    height: 44,
    borderRadius: 22,
    ...Shadows.card,
  },
  playAllBtnText: {
    fontSize: 15,
    color: '#0D0D12',
  },
  glassCircleActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeAccentBtn: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },

  songsListContainer: {
    paddingHorizontal: Spacing.xs,
  },
  songRowWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Spacing.xs,
  },
  reorderControlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 6,
  },
  reorderArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandleGrip: {
    paddingHorizontal: 4,
  },
})

import React, { useCallback, useState, useRef } from 'react'
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native'
import { Swipeable } from 'react-native-gesture-handler'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, FontSizes } from '../constants/theme'
import { Thumbnail } from './Thumbnail'
import { Text } from './Text'
import { formatDuration } from '../utils/format'
import { usePlayerStore } from '../stores/playerStore'
import { useFavorites } from '../hooks/useFavorites'
import { usePlaylists } from '../hooks/usePlaylists'
import { useDownloadStore } from '../stores/downloadStore'
import { useToastStore } from '../stores/toastStore'
import type { DownloadFormat } from '../types'

export interface SongRowData {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  subtitle?: string
  palette?: { primary: string; secondary: string } | null
}

interface Props {
  song: SongRowData
  isCurrent?: boolean
  showActions?: boolean
  onPress?: () => void
  onRemove?: () => void
}

export function SongRow({ song, isCurrent = false, showActions = true, onPress, onRemove }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const swipeableRef = useRef<Swipeable>(null)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const pushToast = useToastStore((s) => s.pushToast)

  const handlePlay = useCallback(() => {
    if (onPress) {
      onPress()
      return
    }
    playTrack(song)
  }, [onPress, song, playTrack])

  const renderLeftActions = () => {
    return (
      <View style={styles.swipeActionLeft}>
        <MaterialIcons name="queue-music" size={28} color={Colors.bgBase} />
      </View>
    )
  }

  const renderRightActions = () => {
    return (
      <View style={styles.swipeActionRight}>
        <MaterialIcons name="playlist-play" size={28} color={Colors.bgBase} />
      </View>
    )
  }

  const handleSwipeLeftOpen = () => {
    addToQueue(song)
    pushToast('success', 'Added to queue')
    setTimeout(() => {
      swipeableRef.current?.close()
    }, 200)
  }

  const handleSwipeRightOpen = () => {
    usePlayerStore.getState().insertNext(song)
    pushToast('success', 'Playing next')
    setTimeout(() => {
      swipeableRef.current?.close()
    }, 200)
  }

  return (
    <>
      <Swipeable
        ref={swipeableRef}
        renderLeftActions={renderLeftActions}
        renderRightActions={renderRightActions}
        onSwipeableOpen={(direction) => {
          if (direction === 'left') handleSwipeLeftOpen()
          if (direction === 'right') handleSwipeRightOpen()
        }}
        overshootLeft={false}
        overshootRight={false}
      >
        <TouchableOpacity
          onPress={handlePlay}
          activeOpacity={0.7}
          style={[
            styles.row,
            isCurrent && styles.rowActive,
            !isCurrent && song.palette ? { backgroundColor: `${song.palette.primary}1A`, borderLeftColor: song.palette.primary } : { backgroundColor: Colors.bgBase, borderLeftColor: 'transparent' }
          ]}
        >
        <Thumbnail uri={song.thumbnail_url} size={48} />
        <View style={styles.info}>
          <Text
            size="sm"
            weight="medium"
            numberOfLines={1}
            style={isCurrent ? { color: Colors.accent } : undefined}
          >
            {song.title}
          </Text>
          <Text variant="tertiary" size="xs" numberOfLines={1} style={styles.channel}>
            {song.subtitle ?? song.channel}
          </Text>
        </View>
        <Text variant="tertiary" size="sm" style={styles.duration}>
          {formatDuration(song.duration)}
        </Text>
        {onRemove && (
          <TouchableOpacity
            onPress={onRemove}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.menuBtn}
          >
            <MaterialIcons name="close" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        {showActions && (
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.menuBtn}
          >
            <MaterialIcons name="more-vert" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        </TouchableOpacity>
      </Swipeable>
      {menuOpen && (
        <SongMenu song={song} onClose={() => setMenuOpen(false)} addToQueue={addToQueue} />
      )}
    </>
  )
}

// ─── Contextual menu ──────────────────────────────────────────────────────────

function SongMenu({
  song,
  onClose,
  addToQueue,
}: {
  song: SongRowData
  onClose: () => void
  addToQueue: (s: SongRowData) => void
}) {
  const { isFavorited, toggleFavorite } = useFavorites(song.video_id, song)
  const { playlists, addSong } = usePlaylists()
  const { startDownload } = useDownloadStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const [showPlaylists, setShowPlaylists] = useState(false)
  const [showDownload, setShowDownload] = useState(false)

  const handleAddToQueue = () => {
    addToQueue(song)
    pushToast('success', 'Added to queue')
    onClose()
  }

  const handleFavorite = async () => {
    await toggleFavorite()
    pushToast('success', isFavorited ? 'Removed from favorites' : 'Added to favorites')
    onClose()
  }

  const handleAddToPlaylist = async (playlistId: string, playlistTitle: string) => {
    await addSong(playlistId, {
      video_id: song.video_id,
      title: song.title,
      channel: song.channel,
      thumbnail_url: song.thumbnail_url,
      duration: song.duration,
    })
    pushToast('success', `Added to ${playlistTitle}`)
    onClose()
  }

  const handleDownload = async (format: DownloadFormat) => {
    try {
      await startDownload({
        video_id: song.video_id,
        title: song.title,
        channel: song.channel,
        thumbnail_url: song.thumbnail_url,
        duration: song.duration,
        format,
      })
      pushToast('success', `Downloading as ${format.toUpperCase()}…`)
    } catch (e: any) {
      pushToast('error', e.message ?? 'Download failed')
    }
    onClose()
  }

  if (showPlaylists) {
    return (
      <BottomSheet onClose={onClose} title="Add to playlist">
        {playlists.length === 0 ? (
          <Text variant="tertiary" style={{ padding: Spacing.base }}>No playlists yet.</Text>
        ) : (
          playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              style={styles.menuItem}
              onPress={() => handleAddToPlaylist(pl.id, pl.title)}
            >
              <MaterialIcons name="playlist-add" size={20} color={Colors.textSecondary} />
              <Text size="sm">{pl.title}</Text>
            </TouchableOpacity>
          ))
        )}
      </BottomSheet>
    )
  }

  if (showDownload) {
    return (
      <BottomSheet onClose={onClose} title="Download format">
        {(['mp3', 'm4a'] as DownloadFormat[]).map((fmt) => (
          <TouchableOpacity
            key={fmt}
            style={styles.menuItem}
            onPress={() => handleDownload(fmt)}
          >
            <MaterialIcons name="download" size={20} color={Colors.textSecondary} />
            <Text size="sm">{fmt.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </BottomSheet>
    )
  }

  return (
    <BottomSheet onClose={onClose} title={song.title}>
      <TouchableOpacity style={styles.menuItem} onPress={() => {
        usePlayerStore.getState().insertNext(song)
        pushToast('success', 'Playing next')
        onClose()
      }}>
        <MaterialIcons name="playlist-play" size={20} color={Colors.textSecondary} />
        <Text size="sm">Play next</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.menuItem} onPress={handleAddToQueue}>
        <MaterialIcons name="queue-music" size={20} color={Colors.textSecondary} />
        <Text size="sm">Add to queue</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.menuItem} onPress={handleFavorite}>
        <MaterialIcons
          name={isFavorited ? 'favorite' : 'favorite-border'}
          size={20}
          color={isFavorited ? Colors.accent : Colors.textSecondary}
        />
        <Text size="sm">{isFavorited ? 'Remove from favorites' : 'Add to favorites'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.menuItem} onPress={() => setShowPlaylists(true)}>
        <MaterialIcons name="playlist-add" size={20} color={Colors.textSecondary} />
        <Text size="sm">Add to playlist</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.menuItem} onPress={() => setShowDownload(true)}>
        <MaterialIcons name="download" size={20} color={Colors.textSecondary} />
        <Text size="sm">Download</Text>
      </TouchableOpacity>
    </BottomSheet>
  )
}

function BottomSheet({
  children,
  onClose,
  title,
}: {
  children: React.ReactNode
  onClose: () => void
  title: string
}) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay} />
      </TouchableWithoutFeedback>
      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <Text weight="semibold" numberOfLines={1} style={styles.sheetTitle}>{title}</Text>
        <ScrollView>{children}</ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    borderLeftWidth: 8,
  },
  rowActive: { backgroundColor: Colors.bgSurface, borderLeftColor: Colors.black },
  info: { flex: 1, minWidth: 0 },
  channel: { marginTop: 2 },
  duration: { marginLeft: Spacing.xs, fontVariant: ['tabular-nums'] },
  menuBtn: { padding: 4 },
  swipeActionLeft: {
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    paddingLeft: Spacing.xl,
    flex: 1,
  },
  swipeActionRight: {
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: Spacing.xl,
    flex: 1,
  },
  // menu / sheet
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: Colors.bgElevated,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingBottom: Spacing['2xl'],
    paddingTop: Spacing.sm,
    maxHeight: '70%',
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderColor: Colors.black,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  sheetTitle: {
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
    fontSize: FontSizes.xs,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
  },
})

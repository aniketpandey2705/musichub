import React, { useCallback, useState, useRef } from 'react'
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Swipeable } from 'react-native-gesture-handler'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, FontSizes, FontWeights, Shadows } from '../constants/theme'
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
    if (onPress) { onPress(); return }
    playTrack(song)
  }, [onPress, song, playTrack])

  // Left swipe → Add to Queue
  const renderLeftActions = () => (
    <View style={styles.swipeLeft}>
      <MaterialIcons name="queue-music" size={24} color={Colors.bgBase} />
      <Text size="xs" weight="medium" style={{ color: Colors.bgBase }}>Queue</Text>
    </View>
  )

  // Right swipe → Play Next
  const renderRightActions = () => (
    <View style={styles.swipeRight}>
      <MaterialIcons name="playlist-play" size={24} color={Colors.bgBase} />
      <Text size="xs" weight="medium" style={{ color: Colors.bgBase }}>Next</Text>
    </View>
  )

  const handleSwipeLeftOpen = () => {
    addToQueue(song)
    pushToast('success', 'Added to queue')
    setTimeout(() => swipeableRef.current?.close(), 200)
  }

  const handleSwipeRightOpen = () => {
    usePlayerStore.getState().insertNext(song)
    pushToast('success', 'Playing next')
    setTimeout(() => swipeableRef.current?.close(), 200)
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
          onLongPress={() => setMenuOpen(true)}
          activeOpacity={0.7}
          style={[styles.row, isCurrent && styles.rowActive]}
        >
          <Thumbnail uri={song.thumbnail_url} size={56} radius={Radii.base} />
          <View style={styles.info}>
            <Text
              size="md"
              weight="semibold"
              numberOfLines={1}
              style={isCurrent ? { color: Colors.accent } : undefined}
            >
              {song.title}
            </Text>
            <Text variant="tertiary" size="xs" numberOfLines={1} style={styles.channel}>
              By {song.subtitle ?? song.channel} • {formatDuration(song.duration)}
            </Text>
          </View>
          {onRemove ? (
            <TouchableOpacity
              onPress={onRemove}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.actionBtn}
            >
              <MaterialIcons name="close" size={18} color={Colors.textTertiary} />
            </TouchableOpacity>
          ) : (
            <View style={styles.playIconBtn}>
              <MaterialIcons name="play-arrow" size={18} color={Colors.textPrimary} />
            </View>
          )}
        </TouchableOpacity>
      </Swipeable>

      {menuOpen && (
        <SongMenu song={song} onClose={() => setMenuOpen(false)} addToQueue={addToQueue} />
      )}
    </>
  )
}

// ─── Context menu bottom sheet ────────────────────────────────────────────────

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
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Download failed'
      pushToast('error', msg)
    }
    onClose()
  }

  if (showPlaylists) {
    return (
      <GlassSheet onClose={onClose} title="Add to playlist">
        {playlists.length === 0 ? (
          <Text variant="tertiary" style={sheetStyles.emptyMsg}>
            No playlists yet.
          </Text>
        ) : (
          playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              style={sheetStyles.menuItem}
              onPress={() => handleAddToPlaylist(pl.id, pl.title)}
            >
              <MaterialIcons name="playlist-add" size={20} color={Colors.textSecondary} />
              <Text size="sm">{pl.title}</Text>
            </TouchableOpacity>
          ))
        )}
      </GlassSheet>
    )
  }

  if (showDownload) {
    return (
      <GlassSheet onClose={onClose} title="Download format">
        {(['mp3', 'm4a'] as DownloadFormat[]).map((fmt) => (
          <TouchableOpacity
            key={fmt}
            style={sheetStyles.menuItem}
            onPress={() => handleDownload(fmt)}
          >
            <MaterialIcons name="download" size={20} color={Colors.textSecondary} />
            <Text size="sm">{fmt.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </GlassSheet>
    )
  }

  return (
    <GlassSheet onClose={onClose} title={song.title}>
      <SheetItem
        icon="playlist-play"
        label="Play next"
        onPress={() => {
          usePlayerStore.getState().insertNext(song)
          pushToast('success', 'Playing next')
          onClose()
        }}
      />
      <SheetItem icon="queue-music" label="Add to queue" onPress={handleAddToQueue} />
      <SheetItem
        icon={isFavorited ? 'favorite' : 'favorite-border'}
        label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
        onPress={handleFavorite}
        color={isFavorited ? Colors.danger : undefined}
      />
      <SheetItem
        icon="playlist-add"
        label="Add to playlist"
        onPress={() => setShowPlaylists(true)}
      />
      <SheetItem icon="download" label="Download" onPress={() => setShowDownload(true)} />
    </GlassSheet>
  )
}

// ─── Shared glass bottom sheet ────────────────────────────────────────────────

export function GlassSheet({
  children,
  onClose,
  title,
}: {
  children: React.ReactNode
  onClose: () => void
  title: string
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={sheetStyles.modalWrapper}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={sheetStyles.overlay} />
        </TouchableWithoutFeedback>
        <View style={[sheetStyles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <View style={sheetStyles.handle} />
        <Text
          size="xs"
          weight="semibold"
          variant="tertiary"
          style={sheetStyles.sheetTitle}
          numberOfLines={1}
        >
          {title.toUpperCase()}
        </Text>
        <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </View>
      </View>
    </Modal>
  )
}

function SheetItem({
  icon,
  label,
  onPress,
  color,
}: {
  icon: keyof typeof MaterialIcons.glyphMap
  label: string
  onPress: () => void
  color?: string
}) {
  return (
    <TouchableOpacity style={sheetStyles.menuItem} onPress={onPress}>
      <MaterialIcons name={icon} size={20} color={color ?? Colors.textSecondary} />
      <Text size="sm" style={color ? { color } : undefined}>
        {label}
      </Text>
    </TouchableOpacity>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,       // was Spacing.sm + 2 (arbitrary offset — now on-scale)
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    backgroundColor: Colors.bgBase,
  },
  rowActive: {
    backgroundColor: 'rgba(198,241,53,0.06)',
  },
  info: { flex: 1, minWidth: 0, gap: Spacing.xs },  // gap replaces hardcoded marginTop on channel
  channel: {},                                        // marginTop removed — handled by info gap
  actionBtn: { padding: 4 },
  playIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Swipe actions
  swipeLeft: {
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  swipeRight: {
    backgroundColor: 'rgba(198,241,53,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
})

const sheetStyles = StyleSheet.create({
  modalWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.bgOverlay,
  },
  sheet: {
    backgroundColor: Colors.bgSheet,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingTop: Spacing.sm,
    maxHeight: '75%',
    ...Shadows.float,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  sheetTitle: {
    letterSpacing: 0.8,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
  },
  emptyMsg: {
    padding: Spacing.base,
  },
})

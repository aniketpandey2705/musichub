import React, { useCallback, useState, useRef } from 'react'
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable'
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
  const swipeableRef = useRef<any>(null)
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
      <MaterialIcons name="queue-music" size={22} color={Colors.accentInk} />
      <Text size="xs" weight="semibold" style={{ color: Colors.accentInk }}>Queue</Text>
    </View>
  )

  // Right swipe → Play Next
  const renderRightActions = () => (
    <View style={styles.swipeRight}>
      <MaterialIcons name="playlist-play" size={22} color={Colors.accentInk} />
      <Text size="xs" weight="semibold" style={{ color: Colors.accentInk }}>Next</Text>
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
        onSwipeableOpen={(direction: 'left' | 'right') => {
          if (direction === 'left') handleSwipeLeftOpen()
          if (direction === 'right') handleSwipeRightOpen()
        }}
        overshootLeft={false}
        overshootRight={false}
        friction={2.5}
        leftThreshold={90}
        rightThreshold={90}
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
            <View style={[styles.playIconBtn, isCurrent && styles.playIconBtnActive]}>
              <MaterialIcons
                name={isCurrent ? 'equalizer' : 'play-arrow'}
                size={18}
                color={isCurrent ? Colors.accent : Colors.textPrimary}
              />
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
            No playlists created yet.
          </Text>
        ) : (
          playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              style={sheetStyles.menuItem}
              onPress={() => handleAddToPlaylist(pl.id, pl.title)}
            >
              <View style={sheetStyles.iconBadge}>
                <MaterialIcons name="playlist-add" size={20} color={Colors.accent} />
              </View>
              <Text weight="semibold" size="sm" style={sheetStyles.menuLabel}>{pl.title}</Text>
            </TouchableOpacity>
          ))
        )}
      </GlassSheet>
    )
  }

  if (showDownload) {
    return (
      <GlassSheet onClose={onClose} title="Select Download Format">
        {(['mp3', 'm4a'] as DownloadFormat[]).map((fmt) => (
          <TouchableOpacity
            key={fmt}
            style={sheetStyles.menuItem}
            onPress={() => handleDownload(fmt)}
          >
            <View style={sheetStyles.iconBadge}>
              <MaterialIcons name="file-download" size={20} color={Colors.accent} />
            </View>
            <Text weight="semibold" size="sm" style={sheetStyles.menuLabel}>{fmt.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </GlassSheet>
    )
  }

  return (
    <GlassSheet onClose={onClose} title="Song Actions">
      {/* Song Header Preview inside sheet */}
      <View style={sheetStyles.songHeaderPreview}>
        <Thumbnail uri={song.thumbnail_url} size={44} radius={10} />
        <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
          <Text weight="bold" size="sm" numberOfLines={1} style={{ color: '#FFFFFF' }}>
            {song.title}
          </Text>
          <Text weight="medium" size="xs" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>
            {song.channel}
          </Text>
        </View>
      </View>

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
      <SheetItem icon="file-download" label="Download MP3" onPress={() => setShowDownload(true)} />
    </GlassSheet>
  )
}

// ─── Shared glass bottom sheet ────────────────────────────────────────────────

import { BlurView } from 'expo-blur'

export function GlassSheet({
  children,
  onClose,
  title,
}: {
  children: React.ReactNode
  onClose: () => void
  title: string
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={sheetStyles.centeredWrapper}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill}>
            <BlurView
              intensity={75}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
            <View style={sheetStyles.overlayDim} />
          </View>
        </TouchableWithoutFeedback>

        <View style={sheetStyles.centeredCard}>
          <View style={sheetStyles.cardHeader}>
            <Text weight="bold" style={sheetStyles.cardTitle} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <MaterialIcons name="close" size={20} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
            {children}
          </ScrollView>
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
      <View style={sheetStyles.iconBadge}>
        <MaterialIcons name={icon} size={20} color={color ?? '#FFFFFF'} />
      </View>
      <Text weight="semibold" size="sm" style={color ? { color } : sheetStyles.menuLabel}>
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
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    backgroundColor: Colors.bgBase,
  },
  rowActive: {
    backgroundColor: '#101015',
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
    paddingLeft: Spacing.base - 3,
  },
  info: { flex: 1, minWidth: 0, gap: Spacing.xs },
  channel: {},
  actionBtn: { padding: 4 },
  playIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIconBtnActive: {
    backgroundColor: Colors.accentMuted,
  },
  swipeLeft: {
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  swipeRight: {
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
})

const sheetStyles = StyleSheet.create({
  centeredWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  overlayDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  centeredCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#12121A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: Spacing.base,
    ...Shadows.float,
    zIndex: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardTitle: {
    fontSize: 15,
    color: '#FFFFFF',
    flex: 1,
  },
  songHeaderPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 10,
    borderRadius: 12,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  emptyMsg: {
    padding: Spacing.base,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.5)',
  },
})

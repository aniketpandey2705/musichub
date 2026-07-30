import React, { useCallback } from 'react'
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StatusBar,
  Pressable,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { MaterialIcons } from '@expo/vector-icons'
import Slider from '@react-native-community/slider'
import { Colors, Spacing, Radii, FontSizes, BorderWidths, Shadows } from '../constants/theme'
import { usePlayerStore } from '../stores/playerStore'
import { Thumbnail } from '../components/Thumbnail'
import { Text } from '../components/Text'
import { IconButton } from '../components/IconButton'
import { NeoIconButton } from '../components/NeoIconButton'
import { SongRow } from '../components/SongRow'
import { formatDuration } from '../utils/format'
import { useFavorites } from '../hooks/useFavorites'
import { useToastStore } from '../stores/toastStore'
import { useDownloadStore } from '../stores/downloadStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const ART_SIZE = Math.min(SCREEN_WIDTH - Spacing['2xl'] * 2, 320)

type Props = NativeStackScreenProps<any, 'FullPlayer'>

export function FullPlayerScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const {
    queue, currentIndex, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueVisible,
    togglePlayPause, playNext, playPrev, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, removeFromQueue, jumpToIndex, clearQueue,
    toggleQueueVisible, addToQueue,
  } = usePlayerStore()

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  const pushToast = useToastStore((s) => s.pushToast)
  const startDownload = useDownloadStore((s) => s.startDownload)

  const { isFavorited, toggleFavorite } = useFavorites(
    track?.video_id ?? '',
    track
      ? { title: track.title, channel: track.channel, thumbnail_url: track.thumbnail_url, duration: track.duration }
      : undefined
  )

  const handleFavorite = useCallback(async () => {
    if (!track) return
    try {
      await toggleFavorite()
      pushToast('success', isFavorited ? 'Removed from favorites' : 'Added to favorites')
    } catch (e: any) {
      pushToast('error', e.message ?? 'Failed to update favorite')
    }
  }, [track, isFavorited, toggleFavorite, pushToast])

  const repeatIcon = repeat === 'none' ? 'repeat' : repeat === 'all' ? 'repeat' : 'repeat-one'

  if (!track) return null

  const palette = track.palette
  const tintColor = palette?.primary ? `${palette.primary}33` : Colors.bgBase

  return (
    <View style={[styles.root, { paddingTop: insets.top, backgroundColor: tintColor }]}>
      <StatusBar barStyle="light-content" />

      {/* Blurred background */}
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri: track.thumbnail_url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={60}
          transition={500}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(253, 249, 241, 0.75)' }]} />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={8}>
          <MaterialIcons name="keyboard-arrow-down" size={28} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text size="xs" weight="semibold" variant="tertiary" style={styles.headerTitle}>
          NOW PLAYING
        </Text>
        <TouchableOpacity onPress={toggleQueueVisible} hitSlop={8}>
          <MaterialIcons
            name="queue-music"
            size={24}
            color={isQueueVisible ? Colors.accent : Colors.textTertiary}
          />
        </TouchableOpacity>
      </View>

      {isQueueVisible ? (
        /* Queue view */
        <ScrollView style={styles.queueScroll} contentContainerStyle={styles.queueContent}>
          <View style={styles.queueHeader}>
            <Text weight="semibold">Queue ({queue.length})</Text>
            {queue.length > 0 && (
              <TouchableOpacity onPress={() => { clearQueue(); navigation.goBack() }}>
                <Text variant="danger" size="sm">Clear</Text>
              </TouchableOpacity>
            )}
          </View>
          {queue.map((t, i) => (
            <SongRow
              key={t.tempId}
              song={t}
              isCurrent={i === currentIndex}
              onPress={() => jumpToIndex(i)}
              onRemove={() => removeFromQueue(i)}
            />
          ))}
        </ScrollView>
      ) : (
        /* Player view */
        <ScrollView
          contentContainerStyle={styles.playerContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Artwork */}
          <View style={styles.artContainer}>
            <Image
              source={{ uri: track.thumbnail_url }}
              style={styles.art}
              contentFit="cover"
            />
          </View>

          {/* Track info */}
          <View style={styles.trackInfo}>
            <Text size="xl" weight="semibold" numberOfLines={2} style={styles.title}>
              {track.title}
            </Text>
            <Text variant="secondary" size="md" numberOfLines={1}>
              {track.channel}
            </Text>
          </View>

          {/* Action Buttons Row */}
          <View style={styles.actionsRow}>
            <NeoIconButton 
              icon="queue-music" 
              color="#3B82F6" 
              onPress={() => {
                addToQueue(track)
                pushToast('success', 'Added to queue')
              }} 
            />
            <NeoIconButton 
              icon="download" 
              color="#10B981" 
              onPress={async () => {
                try {
                  await startDownload({
                    video_id: track.video_id,
                    title: track.title,
                    channel: track.channel,
                    thumbnail_url: track.thumbnail_url,
                    duration: track.duration,
                    format: 'mp3',
                  })
                  pushToast('success', 'Downloading as MP3…')
                } catch (e: any) {
                  pushToast('error', e.message ?? 'Download failed')
                }
              }} 
            />
            <NeoIconButton 
              icon={isFavorited ? 'favorite' : 'favorite-border'} 
              color="#F43F5E" 
              isActive={isFavorited} 
              onPress={handleFavorite} 
            />
          </View>

          {/* Seek slider */}
          <View style={styles.seekRow}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={track.duration || 1}
              value={currentTime}
              minimumTrackTintColor={Colors.accent}
              maximumTrackTintColor={Colors.borderDefault}
              thumbTintColor={Colors.accent}
              onSlidingComplete={seek}
            />
            <View style={styles.timeRow}>
              <Text variant="tertiary" size="xs" style={styles.mono}>
                {formatDuration(Math.floor(currentTime))}
              </Text>
              <Text variant="tertiary" size="xs" style={styles.mono}>
                {formatDuration(track.duration)}
              </Text>
            </View>
          </View>

          {/* Transport controls */}
          <View style={styles.transport}>
            <IconButton onPress={toggleShuffle}>
              <MaterialIcons
                name="shuffle"
                size={22}
                color={shuffle ? Colors.accent : Colors.textTertiary}
              />
            </IconButton>
            <IconButton onPress={playPrev}>
              <MaterialIcons name="skip-previous" size={30} color={Colors.textPrimary} />
            </IconButton>
            <Pressable
              onPress={togglePlayPause}
              style={({ pressed }) => [
                styles.playBtn,
                pressed && {
                  transform: [{ translateX: 2 }, { translateY: 2 }],
                  shadowOffset: { width: 2, height: 2 },
                }
              ]}
            >
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={36}
                color={Colors.accentInk}
              />
            </Pressable>
            <IconButton onPress={playNext}>
              <MaterialIcons name="skip-next" size={30} color={Colors.textPrimary} />
            </IconButton>
            <IconButton onPress={cycleRepeat}>
              <MaterialIcons
                name={repeatIcon}
                size={22}
                color={repeat !== 'none' ? Colors.accent : Colors.textTertiary}
              />
            </IconButton>
          </View>

          {/* Volume */}
          <View style={styles.volumeRow}>
            <IconButton onPress={toggleMute}>
              <MaterialIcons
                name={isMuted || volume === 0 ? 'volume-off' : volume < 0.5 ? 'volume-down' : 'volume-up'}
                size={20}
                color={Colors.textTertiary}
              />
            </IconButton>
            <Slider
              style={styles.volumeSlider}
              minimumValue={0}
              maximumValue={1}
              value={isMuted ? 0 : volume}
              minimumTrackTintColor={Colors.accent}
              maximumTrackTintColor={Colors.borderDefault}
              thumbTintColor={Colors.accent}
              onValueChange={setVolume}
            />
          </View>
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
    zIndex: 1,
  },
  headerTitle: {
    letterSpacing: 1.2,
  },
  playerContent: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['3xl'],
    gap: Spacing.xl,
  },
  artContainer: {
    width: '100%',
    maxWidth: 400,
    marginTop: Spacing.xl,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    aspectRatio: 1, // 1:1 square for better screen utilization
    ...Shadows.lg,
  },
  art: {
    width: '100%',
    height: '100%',
    borderRadius: Radii.xl,
  },
  trackInfo: {
    width: '100%',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  title: { marginBottom: 4, textAlign: 'center' },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    width: '100%',
  },
  seekRow: { width: '100%' },
  slider: { width: '100%', height: 40 },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  mono: { fontVariant: ['tabular-nums'] },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.sm,
  },
  playBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: Spacing.sm,
  },
  volumeSlider: { flex: 1, height: 40 },
  // Queue
  queueScroll: { flex: 1, zIndex: 1 },
  queueContent: { paddingBottom: Spacing['3xl'] },
  queueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
})

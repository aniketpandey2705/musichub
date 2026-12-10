import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Animated,
  Dimensions,
  BackHandler,
  FlatList,
  Modal,
} from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { PanGestureHandler, State, ScrollView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { BlurView } from 'expo-blur'
import { MaterialIcons } from '@expo/vector-icons'
import Slider from '@react-native-community/slider'
import {
  Colors,
  Spacing,
  Radii,
  Shadows,
} from '../constants/theme'
import { usePlayerStore } from '../stores/playerStore'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { formatDuration } from '../utils/format'
import { useFavorites } from '../hooks/useFavorites'
import { usePlaylists } from '../hooks/usePlaylists'
import { useToastStore } from '../stores/toastStore'
import { useDownloadStore } from '../stores/downloadStore'
import { playerApi } from '../api/player'
import { TopNotchFade } from '../components/TopNotchFade'
import { getHighResImageUrl } from '../utils/image'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')
const ART_SIZE = Math.min(SCREEN_WIDTH - 64, 320)

type Props = NativeStackScreenProps<any, 'FullPlayer'>

interface LyricItem {
  id: number
  text: string
  timestampSec: number
}

function parseLineSyncLyrics(rawText: string | null, durationSec: number): LyricItem[] {
  if (!rawText) return []

  let offsetSec = 0
  const offsetMatch = /\[offset\s*:\s*([+-]?\d+)\]/i.exec(rawText)
  if (offsetMatch) {
    offsetSec = parseInt(offsetMatch[1], 10) / 1000
  }

  const lines = rawText.split('\n')
  const items: LyricItem[] = []
  const lineTagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g
  let idCounter = 0

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const matches: RegExpExecArray[] = []
    let m: RegExpExecArray | null
    lineTagRegex.lastIndex = 0
    while ((m = lineTagRegex.exec(trimmed)) !== null) {
      matches.push(m)
    }

    if (matches.length > 0) {
      const cleanText = trimmed
        .replace(lineTagRegex, '')
        .replace(/<\d{1,2}:\d{2}(?:[.:]\d{1,3})?>/g, '')
        .trim()
      if (!cleanText) continue

      for (const match of matches) {
        const min = parseInt(match[1], 10)
        const sec = parseInt(match[2], 10)
        const msStr = match[3] || '0'
        const ms =
          msStr.length === 2
            ? parseInt(msStr, 10) * 10
            : parseInt(msStr.padEnd(3, '0').slice(0, 3), 10)
        const time = Math.max(0, min * 60 + sec + ms / 1000 - offsetSec)
        items.push({ id: idCounter++, text: cleanText, timestampSec: time })
      }
    }
  }

  if (items.length > 0) {
    return items.sort((a, b) => a.timestampSec - b.timestampSec)
  }

  const plainLines = lines
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 0 &&
        !l.startsWith('[ar:') &&
        !l.startsWith('[ti:') &&
        !l.startsWith('[al:') &&
        !l.startsWith('[by:')
    )
  if (plainLines.length === 0) return []
  const dur = durationSec > 0 ? durationSec : 180
  return plainLines.map((text, idx) => ({
    id: idx,
    text,
    timestampSec: (idx / plainLines.length) * dur,
  }))
}

function findActiveIndex(parsedLyrics: LyricItem[], effectiveTime: number): number {
  if (parsedLyrics.length === 0) return -1
  // Small 250ms lookahead compensates for native audio buffer & scroll animation latency
  const t = effectiveTime + 0.25
  let active = 0
  for (let i = 0; i < parsedLyrics.length; i++) {
    if (t >= parsedLyrics[i].timestampSec) {
      active = i
    } else {
      break
    }
  }
  return active
}

// ─── Isolated Scrubber Bar (only this re-renders on currentTime ticks) ──────

const ScrubberBar = memo(function ScrubberBar({
  durationSec,
  seek,
}: {
  durationSec: number
  seek: (t: number) => void
}) {
  const currentTime = usePlayerStore((s) => s.currentTime)
  const [dragging, setDragging] = useState(false)
  const [dragVal, setDragVal] = useState(0)

  const displayTime = dragging ? dragVal : currentTime
  const remainingSec = Math.max(0, Math.floor(durationSec - displayTime))

  return (
    <View style={styles.seekContainer}>
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={durationSec > 0 ? durationSec : 1}
        value={Math.min(displayTime, durationSec > 0 ? durationSec : 1)}
        minimumTrackTintColor={Colors.accent}
        maximumTrackTintColor="rgba(255,255,255,0.16)"
        thumbTintColor={Colors.accent}
        onSlidingStart={(val) => {
          setDragging(true)
          setDragVal(val)
        }}
        onValueChange={(val) => {
          if (dragging) setDragVal(val)
        }}
        onSlidingComplete={(val) => {
          setDragging(false)
          seek(val)
        }}
      />
      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatDuration(Math.floor(displayTime))}</Text>
        <Text style={styles.timeText}>-{formatDuration(remainingSec)}</Text>
      </View>
    </View>
  )
})

// ─── Isolated Borderless Inline Lyrics Preview ──────────────────────────────

const MiniLyricPreview = memo(function MiniLyricPreview({
  parsedLyrics,
  lyricsOffset,
  onPress,
}: {
  parsedLyrics: LyricItem[]
  lyricsOffset: number
  onPress: () => void
}) {
  const currentTime = usePlayerStore((s) => s.currentTime)
  const effectiveTime = currentTime + lyricsOffset
  const activeIdx = findActiveIndex(parsedLyrics, effectiveTime)
  const prevLine = activeIdx > 0 ? parsedLyrics[activeIdx - 1] : null
  const activeLine = activeIdx >= 0 ? parsedLyrics[activeIdx] : null
  const nextLine =
    activeIdx >= 0 && activeIdx + 1 < parsedLyrics.length ? parsedLyrics[activeIdx + 1] : null

  const fadeAnim = useRef(new Animated.Value(1)).current
  const slideAnim = useRef(new Animated.Value(0)).current
  const lastIdxRef = useRef(activeIdx)

  useEffect(() => {
    if (lastIdxRef.current !== activeIdx) {
      lastIdxRef.current = activeIdx
      fadeAnim.setValue(0.35)
      slideAnim.setValue(8)
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          speed: 24,
          bounciness: 3,
        }),
      ]).start()
    }
  }, [activeIdx, fadeAnim, slideAnim])

  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.inlineLyricsWrap}>
      <Animated.View
        style={{
          width: '100%',
          alignItems: 'center',
          gap: 3,
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        {activeLine ? (
          <>
            {prevLine ? (
              <Text numberOfLines={1} style={styles.inlineLyricMuted}>
                {prevLine.text}
              </Text>
            ) : null}
            <Text numberOfLines={1} style={styles.inlineLyricActive}>
              {activeLine.text}
            </Text>
            {nextLine ? (
              <Text numberOfLines={1} style={styles.inlineLyricMuted}>
                {nextLine.text}
              </Text>
            ) : null}
          </>
        ) : (
          <Text numberOfLines={1} style={styles.inlineLyricMuted}>
            Tap for synced lyrics
          </Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  )
})

// ─── Full-Screen Line-Sync Lyrics Overlay (Consistent Audixel Design) ────────

const SyncedLyricsOverlay = memo(function SyncedLyricsOverlay({
  trackTitle,
  trackArtist,
  thumbnailUrl,
  durationSec,
  parsedLyrics,
  loadingLyrics,
  lyricsOffset,
  onChangeOffset,
  onSeek,
  onClose,
}: {
  trackTitle: string
  trackArtist: string
  thumbnailUrl: string
  durationSec: number
  parsedLyrics: LyricItem[]
  loadingLyrics: boolean
  lyricsOffset: number
  onChangeOffset: (next: number) => void
  onSeek: (t: number) => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const currentTime = usePlayerStore((s) => s.currentTime)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause)
  const playPrev = usePlayerStore((s) => s.playPrev)
  const playNext = usePlayerStore((s) => s.playNext)
  const flatListRef = useRef<FlatList>(null)

  const effectiveTime = currentTime + lyricsOffset
  const activeIdx = useMemo(
    () => findActiveIndex(parsedLyrics, effectiveTime),
    [parsedLyrics, effectiveTime]
  )

  useEffect(() => {
    if (flatListRef.current && parsedLyrics.length > 0 && activeIdx >= 0) {
      try {
        flatListRef.current.scrollToIndex({
          index: activeIdx,
          animated: true,
          viewPosition: 0.4,
        })
      } catch {}
    }
  }, [activeIdx, parsedLyrics.length])

  const nudgeOffset = (delta: number) => {
    const next = Math.max(-10, Math.min(10, Math.round((lyricsOffset + delta) * 10) / 10))
    onChangeOffset(next)
  }

  const formattedOffset =
    lyricsOffset === 0
      ? '0.0s'
      : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`

  return (
    <View style={[styles.fullLyricsRoot, { paddingTop: insets.top }]}>
      <TopNotchFade height={insets.top + 28} />

      {/* Same Ambient Backdrop as FullPlayer */}
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri: getHighResImageUrl(thumbnailUrl) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={32}
        />
        <LinearGradient
          colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.78)', '#000000']}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Consistent Header: Back | Centered Eyebrow + Title | Sync Adjust Pill */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.headerCircleBtn} hitSlop={12}>
          <MaterialIcons name="keyboard-arrow-down" size={26} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter} pointerEvents="none">
          <Text style={styles.headerEyebrow}>LYRICS</Text>
          <Text style={styles.lyricsHeaderTitle} numberOfLines={1}>
            {trackTitle} • {trackArtist}
          </Text>
        </View>

        <View style={styles.syncPill}>
          <TouchableOpacity onPress={() => nudgeOffset(-0.2)} style={styles.syncStepBtn} hitSlop={6}>
            <Text style={styles.syncStepText}>−</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onChangeOffset(0)} style={styles.syncValBtn} hitSlop={6}>
            <Text
              style={[
                styles.syncValText,
                lyricsOffset !== 0 && { color: Colors.accent },
              ]}
            >
              {formattedOffset}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => nudgeOffset(0.2)} style={styles.syncStepBtn} hitSlop={6}>
            <Text style={styles.syncStepText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Seamless Depth-of-Field Line-Synced Lyrics */}
      {loadingLyrics ? (
        <View style={styles.lyricsCenter}>
          <Text variant="secondary" size="md">
            Loading synced lyrics…
          </Text>
        </View>
      ) : parsedLyrics.length === 0 ? (
        <View style={styles.lyricsCenter}>
          <MaterialIcons name="subtitles-off" size={36} color={Colors.textTertiary} />
          <Text variant="secondary" size="md" style={{ marginTop: 10 }}>
            No lyrics available for this track.
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <FlatList
            ref={flatListRef}
            data={parsedLyrics}
            keyExtractor={(item) => `lyric-${item.id}`}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: Spacing.lg,
              paddingTop: SCREEN_HEIGHT * 0.22,
              paddingBottom: SCREEN_HEIGHT * 0.30,
              gap: 20,
            }}
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={(info) => {
              try {
                flatListRef.current?.scrollToOffset({
                  offset: info.averageItemLength * info.index,
                  animated: true,
                })
              } catch {}
            }}
            renderItem={({ item, index }: { item: LyricItem; index: number }) => {
              const isActive = index === activeIdx
              const dist = Math.abs(index - activeIdx)

              return (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => onSeek(Math.max(0, item.timestampSec - lyricsOffset))}
                >
                  <Text
                    style={
                      isActive
                        ? styles.lineSyncActive
                        : [
                            styles.lineSyncInactive,
                            dist >= 2 && { opacity: 0.45 },
                          ]
                    }
                  >
                    {item.text}
                  </Text>
                </TouchableOpacity>
              )
            }}
          />
        </View>
      )}

      {/* Consistent Bottom Scrubber + Transport Controls */}
      <View style={[styles.lyricsControlDock, { paddingBottom: insets.bottom + Spacing.base }]}>
        <ScrubberBar durationSec={durationSec} seek={onSeek} />
        <View style={styles.lyricsTransportRow}>
          <TouchableOpacity onPress={playPrev} hitSlop={12} style={styles.lyricsSkipBtn}>
            <MaterialIcons name="skip-previous" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          <Pressable
            onPress={togglePlayPause}
            hitSlop={10}
            style={({ pressed }) => [
              styles.lyricsPlayBtn,
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
          >
            <MaterialIcons
              name={isPlaying ? 'pause' : 'play-arrow'}
              size={32}
              color={Colors.accentInk}
            />
          </Pressable>

          <TouchableOpacity onPress={playNext} hitSlop={12} style={styles.lyricsSkipBtn}>
            <MaterialIcons name="skip-next" size={28} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
})

// ─── Main FullPlayerScreen ────────────────────────────────────────────────────

export function FullPlayerScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const queue = usePlayerStore((s) => s.queue)
  const currentIndex = usePlayerStore((s) => s.currentIndex)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const isQueueVisible = usePlayerStore((s) => s.isQueueVisible)
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause)
  const playNext = usePlayerStore((s) => s.playNext)
  const playPrev = usePlayerStore((s) => s.playPrev)
  const seek = usePlayerStore((s) => s.seek)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue)
  const jumpToIndex = usePlayerStore((s) => s.jumpToIndex)
  const clearQueue = usePlayerStore((s) => s.clearQueue)
  const toggleQueueVisible = usePlayerStore((s) => s.toggleQueueVisible)

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  const pushToast = useToastStore((s) => s.pushToast)
  const startDownload = useDownloadStore((s) => s.startDownload)
  const { playlists, addSong } = usePlaylists()
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const [showLyrics, setShowLyrics] = useState(false)
  const [rawLyricsText, setRawLyricsText] = useState<string | null>(null)
  const [loadingLyrics, setLoadingLyrics] = useState(false)
  const [lyricsOffset, setLyricsOffset] = useState(0)

  const currentVideoId = track?.video_id ?? (track as any)?.id ?? ''
  const durationSec = track?.duration || 0

  useEffect(() => {
    let isCancelled = false
    setRawLyricsText(null)
    setLyricsOffset(0)
    if (currentVideoId && track) {
      setLoadingLyrics(true)
      playerApi
        .getLyrics(currentVideoId, track.title, track.channel)
        .then((data) => {
          if (!isCancelled) {
            setRawLyricsText(data?.lyrics ?? null)
          }
        })
        .catch(() => {
          if (!isCancelled) setRawLyricsText(null)
        })
        .finally(() => {
          if (!isCancelled) setLoadingLyrics(false)
        })
    }
    return () => {
      isCancelled = true
    }
  }, [currentVideoId, track?.title, track?.channel])

  const parsedLyrics = useMemo(
    () => parseLineSyncLyrics(rawLyricsText, durationSec),
    [rawLyricsText, durationSec]
  )

  const { isFavorited, toggleFavorite } = useFavorites(
    currentVideoId,
    track
      ? {
          title: track.title,
          channel: track.channel,
          thumbnail_url: track.thumbnail_url,
          duration: track.duration,
        }
      : undefined
  )

  const heartScale = useRef(new Animated.Value(1)).current
  const artScale = useRef(new Animated.Value(isPlaying ? 1 : 0.94)).current
  const artSpin = useRef(new Animated.Value(0)).current
  const spinAnimRef = useRef<Animated.CompositeAnimation | null>(null)

  useEffect(() => {
    Animated.spring(artScale, {
      toValue: isPlaying ? 1 : 0.94,
      useNativeDriver: true,
      speed: 20,
      bounciness: 4,
    }).start()

    if (isPlaying) {
      spinAnimRef.current = Animated.loop(
        Animated.timing(artSpin, {
          toValue: 1,
          duration: 24000,
          useNativeDriver: true,
        })
      )
      spinAnimRef.current.start()
    } else {
      spinAnimRef.current?.stop()
    }

    return () => {
      spinAnimRef.current?.stop()
    }
  }, [isPlaying, artScale, artSpin])

  const artRotate = artSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (usePlayerStore.getState().isQueueVisible) {
          toggleQueueVisible()
          return true
        }
        if (showLyrics) {
          setShowLyrics(false)
          return true
        }
        return false
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress)
      return () => sub.remove()
    }, [toggleQueueVisible, showLyrics])
  )

  const handleFavorite = useCallback(async () => {
    if (!track) return
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.3, useNativeDriver: true, speed: 45 }),
      Animated.spring(heartScale, { toValue: 1, useNativeDriver: true, speed: 35 }),
    ]).start()
    try {
      await toggleFavorite()
      pushToast('success', isFavorited ? 'Removed from favorites' : 'Added to favorites')
    } catch {
      pushToast('error', 'Failed to update favorite')
    }
  }, [track, isFavorited, toggleFavorite, pushToast, heartScale])

  const handleAddToPlaylist = async (playlistId: string, playlistTitle: string) => {
    if (!track) return
    try {
      await addSong(playlistId, {
        video_id: currentVideoId,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration,
      })
      pushToast('success', `Added to ${playlistTitle}`)
      setShowPlaylistModal(false)
    } catch (e: unknown) {
      pushToast('error', e instanceof Error ? e.message : 'Failed to add song')
    }
  }

  const handleDownloadTrack = async () => {
    if (!track) return
    try {
      await startDownload({
        video_id: currentVideoId,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration,
        format: 'mp3',
      })
      pushToast('success', 'Downloading track as MP3…')
    } catch (err: any) {
      pushToast('error', err?.message || 'Download failed')
    }
  }

  // Swipe down to dismiss modal
  const modalTranslateY = useRef(new Animated.Value(0)).current
  const onModalGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: modalTranslateY } }],
    { useNativeDriver: true }
  )
  const onModalHandlerStateChange = (event: any) => {
    if (event.nativeEvent.state === State.END) {
      if (event.nativeEvent.translationY > 110) {
        Animated.timing(modalTranslateY, {
          toValue: SCREEN_HEIGHT,
          duration: 200,
          useNativeDriver: true,
        }).start(() => navigation.goBack())
      } else {
        Animated.spring(modalTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 3,
        }).start()
      }
    }
  }

  if (!track) return null

  return (
    <PanGestureHandler
      onGestureEvent={onModalGestureEvent}
      onHandlerStateChange={onModalHandlerStateChange}
      activeOffsetY={20}
      enabled={!isQueueVisible && !showLyrics}
    >
      <Animated.View
        style={[
          styles.root,
          { paddingTop: insets.top, transform: [{ translateY: modalTranslateY }] },
        ]}
      >
        {/* Ambient blurred artwork backdrop */}
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={{ uri: getHighResImageUrl(track.thumbnail_url) }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={32}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.30)', 'rgba(0,0,0,0.72)', '#000000']}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={isQueueVisible ? toggleQueueVisible : () => navigation.goBack()}
            hitSlop={12}
            style={styles.headerCircleBtn}
          >
            <MaterialIcons
              name={isQueueVisible ? 'arrow-back' : 'keyboard-arrow-down'}
              size={26}
              color="#FFFFFF"
            />
          </TouchableOpacity>

          <View style={styles.headerCenter} pointerEvents="none">
            <Text style={styles.headerEyebrow}>
              {isQueueVisible ? 'UP NEXT' : 'NOW PLAYING'}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {isQueueVisible
                ? `${queue.length} track${queue.length === 1 ? '' : 's'}`
                : `${currentIndex + 1} of ${queue.length}`}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity onPress={handleFavorite} style={styles.headerCircleBtn} hitSlop={10}>
              <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                <MaterialIcons
                  name={isFavorited ? 'favorite' : 'favorite-border'}
                  size={21}
                  color={isFavorited ? Colors.accent : '#FFFFFF'}
                />
              </Animated.View>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowPlaylistModal(true)}
              style={styles.headerCircleBtn}
              hitSlop={10}
            >
              <MaterialIcons name="playlist-add" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Main Player Content */}
        <View style={[styles.playerBody, { paddingBottom: insets.bottom + Spacing.lg }]}>
          {/* 1. Circular Hero Artwork */}
          <View style={styles.artSection}>
            <Animated.View
              style={[
                styles.artCard,
                { transform: [{ scale: artScale }, { rotate: artRotate }] },
              ]}
            >
              <Image
                source={{ uri: getHighResImageUrl(track.thumbnail_url) }}
                style={styles.artImage}
                contentFit="cover"
                transition={150}
              />
            </Animated.View>
          </View>

          {/* 2. Track Title & Artist on Left + Three Option Icons on Right */}
          <View style={styles.titleActionRow}>
            <View style={styles.infoBlock}>
              <Text numberOfLines={1} style={styles.titleText}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.artistText}>
                {track.channel}
              </Text>
            </View>

            <View style={styles.rightOptionsGroup}>
              <TouchableOpacity
                onPress={() => setShowLyrics(true)}
                style={[styles.optionBtn, showLyrics && styles.optionBtnActive]}
                hitSlop={6}
              >
                <MaterialIcons
                  name="subtitles"
                  size={18}
                  color={showLyrics ? Colors.accent : 'rgba(255,255,255,0.82)'}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDownloadTrack}
                style={styles.optionBtn}
                hitSlop={6}
              >
                <MaterialIcons name="file-download" size={18} color="rgba(255,255,255,0.82)" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleQueueVisible}
                style={[styles.optionBtn, isQueueVisible && styles.optionBtnActive]}
                hitSlop={6}
              >
                <MaterialIcons
                  name="queue-music"
                  size={18}
                  color={isQueueVisible ? Colors.accent : 'rgba(255,255,255,0.82)'}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* 3. Borderless Inline Word-Sync Lyrics */}
          <MiniLyricPreview
            parsedLyrics={parsedLyrics}
            lyricsOffset={lyricsOffset}
            onPress={() => setShowLyrics(true)}
          />

          {/* 4. Scrubber */}
          <ScrubberBar durationSec={durationSec} seek={seek} />

          {/* 5. Instant-Response Transport Row */}
          <View style={styles.transportRow}>
            <TouchableOpacity
              onPress={() => {
                toggleShuffle()
                pushToast('info', !shuffle ? 'Shuffle On' : 'Shuffle Off')
              }}
              hitSlop={12}
              style={styles.sideIconBtn}
            >
              <MaterialIcons
                name="shuffle"
                size={22}
                color={shuffle ? Colors.accent : 'rgba(255,255,255,0.55)'}
              />
            </TouchableOpacity>

            <TouchableOpacity onPress={playPrev} hitSlop={12} style={styles.skipBtn}>
              <MaterialIcons name="skip-previous" size={32} color="#FFFFFF" />
            </TouchableOpacity>

            <Pressable
              onPress={togglePlayPause}
              hitSlop={10}
              style={({ pressed }) => [
                styles.playPrimaryBtn,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={38}
                color={Colors.accentInk}
              />
            </Pressable>

            <TouchableOpacity onPress={playNext} hitSlop={12} style={styles.skipBtn}>
              <MaterialIcons name="skip-next" size={32} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                cycleRepeat()
                const msg =
                  repeat === 'none'
                    ? 'Repeat All'
                    : repeat === 'all'
                    ? 'Repeat One'
                    : 'Repeat Off'
                pushToast('info', msg)
              }}
              hitSlop={12}
              style={styles.sideIconBtn}
            >
              <MaterialIcons
                name={repeat === 'one' ? 'repeat-one' : 'repeat'}
                size={22}
                color={repeat !== 'none' ? Colors.accent : 'rgba(255,255,255,0.55)'}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Queue Overlay */}
        {isQueueVisible && (
          <View style={[styles.queueOverlay, { paddingTop: insets.top + 60 }]}>
            <View style={styles.queueHeader}>
              <Text weight="bold" size="lg">
                Playing Queue ({queue.length})
              </Text>
              {queue.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    clearQueue()
                    navigation.goBack()
                  }}
                >
                  <Text variant="danger" size="sm" weight="semibold">
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
              {queue.map((t, i) => (
                <SongRow
                  key={`${t.video_id ?? (t as any).id ?? i}-${i}`}
                  song={t as any}
                  isCurrent={i === currentIndex}
                  onPress={() => jumpToIndex(i)}
                  onRemove={() => removeFromQueue(i)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Line-Sync Lyrics Overlay */}
        {showLyrics && (
          <SyncedLyricsOverlay
            trackTitle={track.title}
            trackArtist={track.channel}
            thumbnailUrl={track.thumbnail_url}
            durationSec={durationSec}
            parsedLyrics={parsedLyrics}
            loadingLyrics={loadingLyrics}
            lyricsOffset={lyricsOffset}
            onChangeOffset={setLyricsOffset}
            onSeek={seek}
            onClose={() => setShowLyrics(false)}
          />
        )}

        {/* Add to Playlist Modal */}
        <Modal
          visible={showPlaylistModal}
          animationType="fade"
          transparent
          onRequestClose={() => setShowPlaylistModal(false)}
        >
          <View style={styles.modalCenteredWrapper}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setShowPlaylistModal(false)}
            >
              <BlurView intensity={75} tint="dark" style={StyleSheet.absoluteFill} />
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' }} />
            </TouchableOpacity>

            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text weight="bold" size="md">
                  Add to Playlist
                </Text>
                <TouchableOpacity onPress={() => setShowPlaylistModal(false)} hitSlop={10}>
                  <MaterialIcons name="close" size={22} color="rgba(255,255,255,0.6)" />
                </TouchableOpacity>
              </View>

              {playlists.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <MaterialIcons name="playlist-add" size={36} color="rgba(255,255,255,0.3)" />
                  <Text variant="tertiary" size="sm" style={{ marginTop: 8 }}>
                    No playlists created yet.
                  </Text>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                  {playlists.map((pl) => (
                    <TouchableOpacity
                      key={pl.id}
                      style={styles.playlistSelectItem}
                      onPress={() => handleAddToPlaylist(pl.id, pl.title)}
                    >
                      <View style={styles.playlistItemIcon}>
                        <MaterialIcons name="playlist-play" size={22} color={Colors.accent} />
                      </View>
                      <Text weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                        {pl.title}
                      </Text>
                      <MaterialIcons name="add" size={20} color="rgba(255,255,255,0.4)" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </Animated.View>
    </PanGestureHandler>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bgBase,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    zIndex: 10,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.accent,
    letterSpacing: 1.5,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  playerBody: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    justifyContent: 'space-between',
  },
  artSection: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    maxHeight: ART_SIZE + 16,
  },
  artCard: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: ART_SIZE / 2,
    overflow: 'hidden',
    backgroundColor: Colors.cardEmptyBg,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.14)',
    ...Shadows.float,
  },
  artImage: {
    width: '100%',
    height: '100%',
  },
  titleActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  rightOptionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBtnActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  infoBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleText: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  artistText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },

  // Borderless Inline Lyrics
  inlineLyricsWrap: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
  },
  inlineLyricActive: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  inlineLyricMuted: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.38)',
    textAlign: 'center',
  },

  // Scrubber
  seekContainer: {
    width: '100%',
  },
  slider: {
    width: '100%',
    height: 32,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textTertiary,
  },

  // Transport
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
  sideIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPrimaryBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },

  // Utility Pills
  utilityBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  utilityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  utilityBtnActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  utilityText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },

  // Queue Overlay
  queueOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#0A0A0F',
    zIndex: 5,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.glassBorder,
  },

  // Full Lyrics Overlay
  fullLyricsRoot: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
    zIndex: 100,
  },
  lyricsHeaderTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.65)',
    marginTop: 1,
    maxWidth: SCREEN_WIDTH - 210,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 4,
  },
  syncStepBtn: {
    width: 26,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncStepText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  syncValBtn: {
    paddingHorizontal: 4,
  },
  syncValText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
  },
  lyricsCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  lineSyncActive: {
    fontSize: 32,
    lineHeight: 42,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  lineSyncInactive: {
    fontSize: 25,
    lineHeight: 34,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.34)',
    letterSpacing: -0.3,
  },
  lyricsControlDock: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    gap: Spacing.xs,
  },
  lyricsTransportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  lyricsSkipBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsPlayBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },

  // Add to Playlist Modal
  modalCenteredWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.bgSheet,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.glassBorderStrong,
    padding: Spacing.base,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  playlistSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  playlistItemIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.sm,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

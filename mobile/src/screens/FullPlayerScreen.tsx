import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Platform,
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
  FontSizes,
  FontWeights,
  Shadows,
  Fonts,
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
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { getHighResImageUrl } from '../utils/image'


const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')
const ART_SIZE = Math.min(SCREEN_WIDTH - 90, 270)

type Props = NativeStackScreenProps<any, 'FullPlayer'>

interface LyricItem {
  id: number
  text: string
  timestampSec: number
}

export function FullPlayerScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const {
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    shuffle,
    repeat,
    isQueueVisible,
    togglePlayPause,
    playNext,
    playPrev,
    seek,
    toggleShuffle,
    cycleRepeat,
    removeFromQueue,
    jumpToIndex,
    clearQueue,
    toggleQueueVisible,
  } = usePlayerStore()

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  const pushToast = useToastStore((s) => s.pushToast)
  const startDownload = useDownloadStore((s) => s.startDownload)
  const { playlists, addSong } = usePlaylists()
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)

  const handleAddToPlaylist = async (playlistId: string, playlistTitle: string) => {
    if (!track) return
    try {
      await addSong(playlistId, {
        video_id: track.video_id ?? (track as any).id,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration,
      })
      pushToast('success', `Added to ${playlistTitle}`)
      setShowPlaylistModal(false)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to add song'
      pushToast('error', msg)
    }
  }

  const handleDownloadTrack = async () => {
    if (!track) return
    try {
      await startDownload({
        video_id: track.video_id ?? (track as any).id,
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

  const handleToggleShuffle = () => {
    toggleShuffle()
    pushToast('info', !shuffle ? 'Shuffle Enabled 🔀' : 'Shuffle Disabled')
  }

  const handleCycleRepeat = () => {
    cycleRepeat()
    const msg =
      repeat === 'none'
        ? 'Repeat All 🔁'
        : repeat === 'all'
        ? 'Repeat One Track 🔂'
        : 'Repeat Off'
    pushToast('info', msg)
  }



  const { isFavorited, toggleFavorite } = useFavorites(
    track?.video_id ?? '',
    track
      ? {
          title: track.title,
          channel: track.channel,
          thumbnail_url: track.thumbnail_url,
          duration: track.duration,
        }
      : undefined
  )

  // Buffering pulse animation
  const pulseAnim = useRef(new Animated.Value(1)).current
  const [isBuffering, setIsBuffering] = useState(false)

  useEffect(() => {
    if (isBuffering) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.4, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start()
    } else {
      pulseAnim.stopAnimation()
      Animated.timing(pulseAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start()
    }
  }, [isBuffering, pulseAnim])

  // Lyrics state
  const [showLyrics, setShowLyrics] = useState(false)
  const [rawLyricsText, setRawLyricsText] = useState<string | null>(null)
  const [loadingLyrics, setLoadingLyrics] = useState(false)

  const currentVideoId = track?.video_id ?? (track as any)?.id ?? ''
  const durationSec = track?.duration || 0

  useEffect(() => {
    let isCancelled = false
    setRawLyricsText(null)
    setShowLyrics(false)
    if (currentVideoId && track) {
      playerApi.getLyrics(currentVideoId, track.title, track.channel).then((data) => {
        if (!isCancelled) {
          if (data?.lyrics) {
            setRawLyricsText(data.lyrics)
          } else {
            setRawLyricsText(null)
          }
        }
      }).catch(() => {
        if (!isCancelled) setRawLyricsText(null)
      })
    }
    return () => {
      isCancelled = true
    }
  }, [currentVideoId, track?.title, track?.channel])


  // Parse raw lyrics into timestamped LyricItems with offset and multi-tag support
  const parsedLyrics = useMemo<LyricItem[]>(() => {
    if (!rawLyricsText) return []

    // Parse [offset: +/-ms] if present in header
    let offsetSec = 0
    const offsetMatch = /\[offset\s*:\s*([+-]?\d+)\]/i.exec(rawLyricsText)
    if (offsetMatch) {
      offsetSec = parseInt(offsetMatch[1], 10) / 1000
    }

    const lines = rawLyricsText.split('\n')
    const items: LyricItem[] = []
    const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[\.:](\d{1,3}))?\]/g
    let idCounter = 0

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      const matches: RegExpExecArray[] = []
      let m: RegExpExecArray | null
      timeTagRegex.lastIndex = 0
      while ((m = timeTagRegex.exec(trimmed)) !== null) {
        matches.push(m)
      }

      if (matches.length > 0) {
        const text = trimmed.replace(timeTagRegex, '').trim()
        if (text) {
          for (const match of matches) {
            const min = parseInt(match[1], 10)
            const sec = parseInt(match[2], 10)
            const ms = match[3] ? parseFloat(`0.${match[3]}`) : 0
            const time = Math.max(0, min * 60 + sec + ms + offsetSec)
            items.push({ id: idCounter++, text, timestampSec: time })
          }
        }
      }
    }

    if (items.length > 0) {
      return items.sort((a, b) => a.timestampSec - b.timestampSec)
    }

    // Proportional timestamp fallback for plain text lyrics
    const plainLines = lines
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('[ar:') && !l.startsWith('[ti:') && !l.startsWith('[al:') && !l.startsWith('[by:'))

    if (plainLines.length === 0) return []

    const total = plainLines.length
    const duration = durationSec > 0 ? durationSec : 180
    return plainLines.map((text, idx) => ({
      id: idx,
      text,
      timestampSec: (idx / total) * duration,
    }))
  }, [rawLyricsText, durationSec])

  // Compute active line index for real-time synchronization
  const activeLineIndex = useMemo(() => {
    if (parsedLyrics.length === 0) return 0
    let active = 0
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (currentTime >= parsedLyrics[i].timestampSec) {
        active = i
      } else {
        break
      }
    }
    return active
  }, [currentTime, parsedLyrics])

  // Fade-up animation for mini lyrics preview
  const lyricFadeAnim = useRef(new Animated.Value(1)).current
  const lyricTranslateY = useRef(new Animated.Value(0)).current

  useEffect(() => {
    lyricFadeAnim.setValue(0.25)
    lyricTranslateY.setValue(12)
    Animated.parallel([
      Animated.timing(lyricFadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.spring(lyricTranslateY, {
        toValue: 0,
        bounciness: 3,
        speed: 22,
        useNativeDriver: true,
      }),
    ]).start()
  }, [activeLineIndex])

  // Auto-scroll FlatList to active line
  const flatListRef = useRef<FlatList>(null)


  useEffect(() => {
    if (showLyrics && flatListRef.current && parsedLyrics.length > 0) {
      try {
        flatListRef.current.scrollToIndex({
          index: activeLineIndex,
          animated: true,
          viewPosition: 0.35,
        })
      } catch {}
    }
  }, [activeLineIndex, showLyrics, parsedLyrics.length])

  const handleToggleLyrics = async () => {
    if (showLyrics) {
      setShowLyrics(false)
      return
    }
    setShowLyrics(true)
    const targetVideoId = currentVideoId
    if (!rawLyricsText && targetVideoId) {
      setLoadingLyrics(true)
      try {
        const data = await playerApi.getLyrics(targetVideoId, track?.title, track?.channel)
        const activeTrack = usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]
        const activeVideoId = activeTrack?.video_id ?? (activeTrack as any)?.id ?? ''
        if (activeVideoId === targetVideoId) {
          if (data?.lyrics) {
            setRawLyricsText(data.lyrics)
          } else {
            setRawLyricsText('No lyrics found for this track.')
          }
        }
      } catch (err) {
        const activeTrack = usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]
        const activeVideoId = activeTrack?.video_id ?? (activeTrack as any)?.id ?? ''
        if (activeVideoId === targetVideoId) {
          setRawLyricsText('Could not load lyrics. Please try again.')
        }
      } finally {
        setLoadingLyrics(false)
      }
    }
  }

  // Heart toggle pop animation
  const heartScale = useRef(new Animated.Value(1)).current

  // Play/pause icon opacity flash
  const playIconOpacity = useRef(new Animated.Value(1)).current
  const prevIsPlaying = useRef(isPlaying)
  useEffect(() => {
    if (prevIsPlaying.current !== isPlaying) {
      prevIsPlaying.current = isPlaying
      Animated.sequence([
        Animated.timing(playIconOpacity, { toValue: 0.15, duration: 80, useNativeDriver: true }),
        Animated.timing(playIconOpacity, { toValue: 1, duration: 150, useNativeDriver: true }),
      ]).start()
    }
  }, [isPlaying, playIconOpacity])

  // Handle hardware back button on Android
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

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress)
      return () => subscription.remove()
    }, [toggleQueueVisible, showLyrics])
  )

  const handleFavorite = useCallback(async () => {
    if (!track) return
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.35,
        useNativeDriver: true,
        speed: 40,
        bounciness: 6,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
        bounciness: 4,
      }),
    ]).start()
    try {
      await toggleFavorite()
      pushToast('success', isFavorited ? 'Removed from favorites' : 'Added to favorites')
    } catch {
      pushToast('error', 'Failed to update favorite')
    }
  }, [track, isFavorited, toggleFavorite, pushToast, heartScale])

  if (!track) return null

  // Format remaining time with minus sign (e.g. -2:15)
  const remainingSec = Math.max(0, durationSec - Math.floor(currentTime))
  const remainingFormatted = `-${formatDuration(remainingSec)}`

  // Gestures & Animations
  const modalTranslateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current
  const queueTranslateY = useRef(new Animated.Value(isQueueVisible ? 0 : SCREEN_HEIGHT)).current
  const modalPanRef = useRef<any>(null)
  const queuePanRef = useRef<any>(null)
  const scrollRef = useRef<any>(null)

  useEffect(() => {
    Animated.spring(modalTranslateY, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 0,
      speed: 28,
    }).start()
  }, [modalTranslateY])

  useEffect(() => {
    Animated.spring(queueTranslateY, {
      toValue: isQueueVisible ? 0 : SCREEN_HEIGHT,
      useNativeDriver: true,
      bounciness: 2,
      speed: 22,
    }).start()
  }, [isQueueVisible, queueTranslateY])

  const onModalGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: modalTranslateY } }],
    { useNativeDriver: true }
  )

  const onModalHandlerStateChange = (event: any) => {
    if (event.nativeEvent.state === State.END) {
      if (event.nativeEvent.translationY > 120 || event.nativeEvent.velocityY > 600) {
        Animated.timing(modalTranslateY, {
          toValue: SCREEN_HEIGHT,
          duration: 180,
          useNativeDriver: true,
        }).start(() => navigation.goBack())
      } else {
        Animated.spring(modalTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
          speed: 24,
        }).start()
      }
    }
  }

  const onQueueGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: queueTranslateY } }],
    { useNativeDriver: true }
  )

  const onQueueHandlerStateChange = (event: any) => {
    if (event.nativeEvent.state === State.END) {
      if (event.nativeEvent.translationY > 100 || event.nativeEvent.velocityY > 600) {
        Animated.timing(queueTranslateY, {
          toValue: SCREEN_HEIGHT,
          duration: 180,
          useNativeDriver: true,
        }).start(() => {
          if (usePlayerStore.getState().isQueueVisible) {
            toggleQueueVisible()
          }
        })
      } else {
        Animated.spring(queueTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 2,
          speed: 22,
        }).start()
      }
    }
  }

  // Derive preview verses for main player view
  const prevVerse = parsedLyrics.length > 0 ? (parsedLyrics[activeLineIndex - 1]?.text ?? '') : 'Whispers in the midnight breeze,'
  const activeVerse = parsedLyrics.length > 0 ? (parsedLyrics[activeLineIndex]?.text ?? '') : 'Carrying dreams across the seas,'
  const nextVerse = parsedLyrics.length > 0 ? (parsedLyrics[activeLineIndex + 1]?.text ?? '') : 'I close my eyes, let go, and drift away.'

  return (
    <PanGestureHandler
      ref={modalPanRef}
      onGestureEvent={onModalGestureEvent}
      onHandlerStateChange={onModalHandlerStateChange}
      activeOffsetY={[-20, 20]}
      enabled={!isQueueVisible && !showLyrics}
    >
      <Animated.View
        style={[
          styles.root,
          { paddingTop: insets.top, transform: [{ translateY: modalTranslateY }] },
        ]}
      >
        {/* Blurred ambient background image overlay - covers top section till lyrics, solid black below */}
        <View style={StyleSheet.absoluteFill}>
          <View style={{ height: '72%', width: '100%', overflow: 'hidden' }}>
            <Image
              source={{ uri: getHighResImageUrl(track.thumbnail_url) }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              blurRadius={28}
            />
            <LinearGradient
              colors={[
                'rgba(0,0,0,0.02)',
                'rgba(0,0,0,0.06)',
                'rgba(0,0,0,0.15)',
                'rgba(0,0,0,0.30)',
                'rgba(0,0,0,0.52)',
                'rgba(0,0,0,0.76)',
                'rgba(0,0,0,0.94)',
                '#000000',
              ]}
              locations={[0, 0.20, 0.38, 0.54, 0.68, 0.80, 0.90, 1.0]}
              style={StyleSheet.absoluteFill}
            />
          </View>

          <View style={{ flex: 1, backgroundColor: '#000000' }} />
        </View>




        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={isQueueVisible ? toggleQueueVisible : () => navigation.goBack()}
            hitSlop={10}
            style={styles.headerGlassCircleBtn}
          >
            <MaterialIcons
              name={isQueueVisible ? 'arrow-back' : 'keyboard-arrow-down'}
              size={26}
              color="#FFFFFF"
            />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitleText}>
              {isQueueVisible ? `Playing Queue (${queue.length})` : 'Now Playing'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {/* Heart / Favorite */}
            <TouchableOpacity onPress={handleFavorite} style={styles.headerGlassCircleBtn} hitSlop={10}>
              <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                <MaterialIcons
                  name={isFavorited ? 'favorite' : 'favorite-border'}
                  size={22}
                  color={isFavorited ? Colors.danger : '#FFFFFF'}
                />
              </Animated.View>
            </TouchableOpacity>

            {/* Add to Playlist */}
            <TouchableOpacity onPress={() => setShowPlaylistModal(true)} style={styles.headerGlassCircleBtn} hitSlop={10}>
              <MaterialIcons name="playlist-add" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Main Content Layout */}
        <View style={{ flex: 1 }}>
          <View style={styles.playerContent}>
            {/* 1. Circular Artwork */}
            <View style={styles.artWrap}>
              <View style={styles.artContainer}>
                <Image
                  source={{ uri: getHighResImageUrl(track.thumbnail_url) }}
                  style={styles.art}
                  contentFit="cover"
                  transition={150}
                />
              </View>
            </View>

            {/* 2. Track Title & Artist Subtitle */}
            <View style={styles.infoRow}>
              <Text weight="black" numberOfLines={1} style={styles.titleText}>
                {track.title}
              </Text>
              <Text weight="bold" numberOfLines={1} style={styles.artistText}>
                {track.channel}
              </Text>
            </View>

            {/* 3. Inline Apple Music Style Lyrics Preview Stanzas */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleToggleLyrics}
              style={styles.appleLyricsPreviewBox}
            >
              <Animated.View
                style={{
                  width: '100%',
                  alignItems: 'center',
                  opacity: lyricFadeAnim,
                  transform: [{ translateY: lyricTranslateY }],
                }}
              >
                <Text weight="bold" numberOfLines={1} style={styles.lyricSubtleText}>
                  {prevVerse}
                </Text>
                <Text weight="black" numberOfLines={1} style={styles.lyricActiveText}>
                  {activeVerse}
                </Text>
                <Text weight="bold" numberOfLines={1} style={styles.lyricSubtleText}>
                  {nextVerse}
                </Text>
              </Animated.View>
            </TouchableOpacity>

            {/* 4. Seek Slider Bar */}
            <View style={styles.seekContainer}>
              <Animated.View style={{ opacity: isBuffering ? pulseAnim : 1, width: '100%' }}>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={durationSec || 1}
                  value={currentTime}
                  minimumTrackTintColor={Colors.accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor={Colors.accent}
                  onSlidingComplete={seek}
                />
              </Animated.View>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>
                  {formatDuration(Math.floor(currentTime))}
                </Text>
                <Text style={styles.timeText}>
                  {remainingFormatted}
                </Text>
              </View>
            </View>

            {/* 5. Primary Transport Control Bar (Shuffle, Prev, Play/Pause, Next, Repeat) */}
            <View style={styles.transportRow}>
              {/* Shuffle */}
              <TouchableOpacity onPress={handleToggleShuffle} hitSlop={10} style={styles.smallControlBtn}>
                <MaterialIcons
                  name="shuffle"
                  size={22}
                  color={shuffle ? Colors.accent : 'rgba(255,255,255,0.55)'}
                />
              </TouchableOpacity>

              {/* Skip Previous */}
              <TouchableOpacity onPress={playPrev} hitSlop={10} style={styles.controlDarkBtn}>
                <MaterialIcons name="skip-previous" size={28} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Primary Play/Pause (Vibrant Lime Circle) */}
              <Pressable onPress={togglePlayPause} style={styles.playLimeBtn}>
                <Animated.View style={{ opacity: playIconOpacity }}>
                  <MaterialIcons
                    name={isBuffering ? 'hourglass-top' : isPlaying ? 'pause' : 'play-arrow'}
                    size={38}
                    color="#0D0D12"
                  />
                </Animated.View>
              </Pressable>

              {/* Skip Next */}
              <TouchableOpacity onPress={playNext} hitSlop={10} style={styles.controlDarkBtn}>
                <MaterialIcons name="skip-next" size={28} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Repeat */}
              <TouchableOpacity onPress={handleCycleRepeat} hitSlop={10} style={styles.smallControlBtn}>
                <MaterialIcons
                  name={repeat === 'none' ? 'repeat' : repeat === 'all' ? 'repeat' : 'repeat-one'}
                  size={22}
                  color={repeat !== 'none' ? Colors.accent : 'rgba(255,255,255,0.55)'}
                />
              </TouchableOpacity>
            </View>

            {/* 6. Utility Action Pills Bar (Lyrics, Download, Queue) */}
            <View style={styles.utilityPillsRow}>
              <TouchableOpacity onPress={handleToggleLyrics} style={styles.utilityPillBtn}>
                <MaterialIcons name="subtitles" size={16} color={showLyrics ? Colors.accent : 'rgba(255,255,255,0.85)'} />
                <Text style={[styles.utilityPillText, showLyrics && { color: Colors.accent }]}>Lyrics</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleDownloadTrack} style={styles.utilityPillBtn}>
                <MaterialIcons name="file-download" size={16} color="rgba(255,255,255,0.85)" />
                <Text style={styles.utilityPillText}>Download</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={toggleQueueVisible} style={styles.utilityPillBtn}>
                <MaterialIcons name="queue-music" size={16} color={isQueueVisible ? Colors.accent : 'rgba(255,255,255,0.85)'} />
                <Text style={[styles.utilityPillText, isQueueVisible && { color: Colors.accent }]}>Queue</Text>
              </TouchableOpacity>
            </View>

          </View>

          {/* Queue View Sheet Overlay */}
          <PanGestureHandler
            ref={queuePanRef}
            simultaneousHandlers={scrollRef}
            onGestureEvent={onQueueGestureEvent}
            onHandlerStateChange={onQueueHandlerStateChange}
            activeOffsetY={[-20, 20]}
            enabled={isQueueVisible}
          >
            <Animated.View
              pointerEvents={isQueueVisible ? 'auto' : 'none'}
              style={[
                StyleSheet.absoluteFillObject,
                {
                  backgroundColor: '#0D0D12',
                  transform: [{ translateY: queueTranslateY }],
                },
              ]}
            >
              <TopNotchFade height={insets.top + 28} />
              <ScrollView
                ref={scrollRef}
                simultaneousHandlers={queuePanRef}
                style={styles.queueScroll}
                contentContainerStyle={styles.queueContent}
              >
                <View style={styles.queueHeader}>
                  <Text weight="semibold" style={{ color: '#FFF' }}>Queue ({queue.length})</Text>
                  {queue.length > 0 && (
                    <TouchableOpacity
                      onPress={() => {
                        clearQueue()
                        navigation.goBack()
                      }}
                    >
                      <Text variant="danger" size="sm">
                        Clear
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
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
            </Animated.View>
          </PanGestureHandler>
        </View>

        {/* Add to Playlist Centered Blur Modal */}
        <Modal
          visible={showPlaylistModal}
          animationType="fade"
          transparent
          onRequestClose={() => setShowPlaylistModal(false)}
        >
          <View style={styles.modalCenteredWrapper}>
            <TouchableOpacity
              style={StyleSheet.absoluteFillObject}
              activeOpacity={1}
              onPress={() => setShowPlaylistModal(false)}
            >
              <BlurView
                intensity={75}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' }} />
            </TouchableOpacity>

            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text weight="bold" style={{ color: '#FFFFFF', fontSize: 16 }}>Add to Playlist</Text>
                <TouchableOpacity onPress={() => setShowPlaylistModal(false)} hitSlop={10}>
                  <MaterialIcons name="close" size={22} color="rgba(255,255,255,0.6)" />
                </TouchableOpacity>
              </View>

              {playlists.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <MaterialIcons name="playlist-add" size={36} color="rgba(255,255,255,0.3)" />
                  <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginTop: 8 }}>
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
                      <Text weight="semibold" style={styles.playlistSelectTitle}>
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

        {/* Full-Page Apple Music Time-Synced Lyrics Mode */}
        {showLyrics && (
          <View
            style={[
              styles.fullAppleLyricsContainer,
              { position: 'absolute', top: -insets.top, left: 0, right: 0, bottom: 0, zIndex: 1000 },
            ]}
          >
            <TopNotchFade height={insets.top + 34} />
            {/* Ambient Background */}
            <View style={StyleSheet.absoluteFill}>
              <Image
                source={{ uri: track.thumbnail_url }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={30}
              />
              <LinearGradient
                colors={[
                  'rgba(0,0,0,0.02)',
                  'rgba(0,0,0,0.08)',
                  'rgba(0,0,0,0.20)',
                  'rgba(0,0,0,0.40)',
                  'rgba(0,0,0,0.65)',
                  'rgba(0,0,0,0.85)',
                  'rgba(0,0,0,0.96)',
                  '#000000',
                ]}
                locations={[0, 0.18, 0.35, 0.50, 0.65, 0.78, 0.90, 1.0]}
                style={StyleSheet.absoluteFill}
              />
            </View>

            {/* Full Lyrics Top Header with Prominent Back Button */}
            <View style={[styles.fullLyricsHeader, { paddingTop: insets.top + Spacing.xl + Spacing.sm }]}>
              <TouchableOpacity
                onPress={() => setShowLyrics(false)}
                style={styles.headerGlassCircleBtn}
                hitSlop={10}
              >
                <MaterialIcons name="arrow-back" size={26} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: Spacing.xs }}>
                <Text weight="black" numberOfLines={1} style={styles.fullLyricsSongTitle}>
                  {track.title}
                </Text>
                <Text weight="bold" numberOfLines={1} style={styles.fullLyricsArtist}>
                  {track.channel}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowLyrics(false)}
                style={styles.headerGlassCircleBtn}
                hitSlop={10}
              >
                <MaterialIcons name="keyboard-arrow-down" size={26} color="#FFFFFF" />
              </TouchableOpacity>
            </View>


            {/* Time-Synced Lyrics List with Auto-Scroll */}
            {loadingLyrics ? (
              <View style={styles.lyricsLoadingCenter}>
                <Text weight="bold" style={styles.lyricSubtleText}>Loading lyrics...</Text>
              </View>
            ) : parsedLyrics.length === 0 ? (
              <View style={styles.lyricsLoadingCenter}>
                <Text weight="bold" style={styles.lyricSubtleText}>No lyrics available for this song.</Text>
              </View>
            ) : (
              <FlatList
                ref={flatListRef}
                data={parsedLyrics}
                keyExtractor={(item) => `lyric-${item.id}`}
                style={{ flex: 1, paddingHorizontal: Spacing.xl }}
                contentContainerStyle={{
                  paddingTop: SCREEN_HEIGHT * 0.28,
                  paddingBottom: SCREEN_HEIGHT * 0.35,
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
                renderItem={({ item, index }) => {
                  const dist = Math.abs(index - activeLineIndex)
                  const isFocused = dist === 0

                  // Distance-based fade effect for lines above and below
                  let lineOpacity = 1.0
                  let lineScale = 1.0
                  if (dist === 0) {
                    lineOpacity = 1.0
                    lineScale = 1.04
                  } else if (dist === 1) {
                    lineOpacity = 0.55
                    lineScale = 0.98
                  } else if (dist === 2) {
                    lineOpacity = 0.32
                    lineScale = 0.94
                  } else if (dist === 3) {
                    lineOpacity = 0.18
                    lineScale = 0.91
                  } else {
                    lineOpacity = 0.10
                    lineScale = 0.88
                  }

                  return (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => seek(item.timestampSec)}
                      style={[
                        styles.appleLyricLineTouchable,
                        {
                          opacity: lineOpacity,
                          transform: [{ scale: lineScale }],
                        },
                      ]}
                    >
                      <Text
                        weight={isFocused ? 'black' : 'extrabold'}
                        style={[
                          styles.appleFullLyricText,
                          isFocused ? styles.appleFullLyricFocused : styles.appleFullLyricSubtle,
                        ]}
                      >
                        {item.text}
                      </Text>
                    </TouchableOpacity>
                  )
                }}

              />
            )}


            {/* Bottom Integrated Mini Controls Bar */}
            <View style={[styles.lyricsBottomBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
              <View style={styles.seekContainer}>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={durationSec || 1}
                  value={currentTime}
                  minimumTrackTintColor={Colors.accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor={Colors.accent}
                  onSlidingComplete={seek}
                />
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatDuration(Math.floor(currentTime))}</Text>
                  <Text style={styles.timeText}>{remainingFormatted}</Text>
                </View>
              </View>

              <View style={styles.lyricsTransportRow}>
                <TouchableOpacity onPress={handleToggleShuffle} hitSlop={10}>
                  <MaterialIcons
                    name="shuffle"
                    size={22}
                    color={shuffle ? Colors.accent : 'rgba(255,255,255,0.65)'}
                  />
                </TouchableOpacity>

                <TouchableOpacity onPress={playPrev} hitSlop={10} style={styles.controlDarkBtn}>
                  <MaterialIcons name="skip-previous" size={26} color="#FFFFFF" />
                </TouchableOpacity>

                <Pressable onPress={togglePlayPause} style={styles.playLimeBtn}>
                  <MaterialIcons
                    name={isPlaying ? 'pause' : 'play-arrow'}
                    size={36}
                    color="#0D0D12"
                  />
                </Pressable>

                <TouchableOpacity onPress={playNext} hitSlop={10} style={styles.controlDarkBtn}>
                  <MaterialIcons name="skip-next" size={26} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity onPress={handleCycleRepeat} hitSlop={10}>
                  <MaterialIcons
                    name={repeat === 'none' ? 'repeat' : repeat === 'all' ? 'repeat' : 'repeat-one'}
                    size={22}
                    color={repeat !== 'none' ? Colors.accent : 'rgba(255,255,255,0.65)'}
                  />
                </TouchableOpacity>
              </View>

            </View>
          </View>
        )}
      </Animated.View>
    </PanGestureHandler>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },


  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    zIndex: 2,
    position: 'relative',
  },
  headerTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  headerTitleText: {
    fontFamily: Fonts.fullPlayer,
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  headerGlassCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Player Content
  playerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
  },

  // Circular Artwork Container
  artWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  artContainer: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: ART_SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    ...Shadows.float,
  },
  art: {
    width: '100%',
    height: '100%',
  },

  // Track Info
  infoRow: {
    alignItems: 'center',
    width: '100%',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  titleText: {
    fontFamily: Fonts.fullPlayerTitle,
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  artistText: {
    fontFamily: Fonts.fullPlayer,
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.70)',
    textAlign: 'center',
    marginTop: 4,
  },

  // Inline Apple Music Style Lyrics Preview Stanzas
  appleLyricsPreviewBox: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    marginVertical: Spacing.xs,
  },
  lyricSubtleText: {
    fontFamily: Fonts.lyricsSubtle,
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.35)',
    opacity: 0.4,
    textAlign: 'center',
  },

  lyricActiveText: {
    fontFamily: Fonts.lyrics,
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    marginVertical: 4,
  },

  // Seek Container
  seekContainer: {
    width: '100%',
    marginTop: Spacing.xs,
  },
  slider: {
    width: '100%',
    height: 36,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  timeText: {
    fontFamily: Fonts.fullPlayer,
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.65)',
  },

  // Control Bar
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.md,
    marginVertical: Spacing.xs,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
    width: '100%',
    paddingHorizontal: Spacing.sm,
    marginTop: Spacing.xs,
  },

  controlDarkBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playLimeBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },

  // Queue View Sheet
  queueScroll: { flex: 1, zIndex: 1 },
  queueContent: { paddingBottom: Spacing['3xl'] },
  queueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },

  // Full-Page Apple Music Lyrics Mode
  fullAppleLyricsContainer: {
    position: 'absolute',
    zIndex: 100,
    backgroundColor: '#000000',
  },
  fullLyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    zIndex: 10,
  },
  fullLyricsSongTitle: {
    fontFamily: Fonts.fullPlayerTitle,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  fullLyricsArtist: {
    fontFamily: Fonts.fullPlayer,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.60)',
    marginTop: 1,
  },
  lyricsLoadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleLyricLineTouchable: {
    paddingVertical: 10,
    marginVertical: 4,
  },
  appleFullLyricText: {
    letterSpacing: -0.4,
  },
  appleFullLyricFocused: {
    fontFamily: Fonts.lyrics,
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 46,
    color: '#FFFFFF',
    opacity: 1,
  },
  appleFullLyricSubtle: {
    fontFamily: Fonts.lyricsSubtle,
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 40,
    color: 'rgba(255,255,255,0.38)',
  },

  lyricsBottomBar: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    backgroundColor: 'transparent',
    borderTopWidth: 0,
  },
  lyricsTransportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
    marginTop: Spacing.xs,
  },

  // Redesigned Action Layout Styles
  infoAndActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.xs,
    marginTop: Spacing.xs,
  },
  quickActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quickActionIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallControlBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  utilityPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 14,
  },
  utilityPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  utilityPillText: {
    fontFamily: Fonts.fullPlayer,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },

  // Add to Playlist Centered Blur Modal
  modalCenteredWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  modalCard: {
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  playlistSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  playlistItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  playlistSelectTitle: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
  },
})

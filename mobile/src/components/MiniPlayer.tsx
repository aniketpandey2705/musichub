import React, { memo, useEffect, useRef } from 'react'
import { View, Pressable, StyleSheet, Animated, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BlurView } from 'expo-blur'
import { MaterialIcons } from '@expo/vector-icons'
import {
  Colors,
  Spacing,
  Radii,
  MINI_PLAYER_HEIGHT,
  tabBarHeight,
  MINI_PLAYER_MARGIN,
  Shadows,
} from '../constants/theme'
import { usePlayerStore } from '../stores/playerStore'
import { Thumbnail } from './Thumbnail'
import { Text } from './Text'

interface Props {
  onPress: () => void
}

/**
 * Pixel-Perfect Floating Island MiniPlayer.
 * Precision aligned with 12px horizontal padding, balanced controls, and a glowing progress indicator.
 */
const MiniProgressBar = memo(function MiniProgressBar({ duration }: { duration: number }) {
  const currentTime = usePlayerStore((s) => s.currentTime)
  const progress = duration > 0 ? currentTime / duration : 0
  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${Math.min(progress * 100, 100)}%`,
            backgroundColor: Colors.accent,
          },
        ]}
      />
    </View>
  )
})

export function MiniPlayer({ onPress }: Props) {
  const insets = useSafeAreaInsets()
  const queue = usePlayerStore((s) => s.queue)
  const currentIndex = usePlayerStore((s) => s.currentIndex)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause)
  const playNext = usePlayerStore((s) => s.playNext)

  const track = currentIndex >= 0 ? queue[currentIndex] : null

  // ── Mount animation ──────────────────────────────────────────────────────────
  const mountAnim = useRef(new Animated.Value(0)).current
  const prevTrackId = useRef<string | null>(null)

  useEffect(() => {
    if (track && track.tempId !== prevTrackId.current) {
      prevTrackId.current = track.tempId
      mountAnim.setValue(0)
      Animated.spring(mountAnim, {
        toValue: 1,
        useNativeDriver: true,
        bounciness: 4,
        speed: 20,
      }).start()
    }
  }, [track, mountAnim])

  // ── Play/pause icon flash animation ─────────────────────────────────────────
  const iconOpacity = useRef(new Animated.Value(1)).current
  const prevIsPlaying = useRef(isPlaying)

  useEffect(() => {
    if (prevIsPlaying.current !== isPlaying) {
      prevIsPlaying.current = isPlaying
      Animated.sequence([
        Animated.timing(iconOpacity, { toValue: 0.2, duration: 80, useNativeDriver: true }),
        Animated.timing(iconOpacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]).start()
    }
  }, [isPlaying, iconOpacity])

  if (!track) return null

  const translateY = mountAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  })
  const opacity = mountAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  })

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          bottom: tabBarHeight(insets.bottom) + MINI_PLAYER_MARGIN,
          transform: [{ translateY }],
          opacity,
        },
      ]}
    >
      <BlurView
        intensity={Platform.OS === 'android' ? 0 : 85}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />

      {/* Elevated Dark Surface Background */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: 'rgba(18, 18, 26, 0.95)',
          },
        ]}
      />

      <Pressable style={styles.container} onPress={onPress}>
        {/* Track Thumbnail */}
        <View style={styles.thumbWrap}>
          <Thumbnail uri={track.thumbnail_url} size={44} radius={10} />
        </View>

        {/* Track Title & Artist */}
        <View style={styles.info}>
          <Text weight="bold" numberOfLines={1} style={styles.titleText}>
            {track.title}
          </Text>
          <Text weight="medium" numberOfLines={1} style={styles.artistText}>
            {track.channel}
          </Text>
        </View>

        {/* Control Buttons */}
        <View style={styles.controls}>
          {/* Play/Pause Button */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation()
              togglePlayPause()
            }}
            style={styles.playBtn}
            hitSlop={6}
          >
            <Animated.View style={{ opacity: iconOpacity }}>
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={22}
                color={Colors.accentInk}
              />
            </Animated.View>
          </Pressable>

          {/* Next Button */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation()
              playNext()
            }}
            style={styles.nextBtn}
            hitSlop={6}
          >
            <MaterialIcons name="skip-next" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      </Pressable>

      {/* Bottom Glowing Progress Line */}
      <MiniProgressBar duration={track.duration} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.sm,
    right: Spacing.sm,
    height: 60,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.60,
    shadowRadius: 12,
    elevation: 12,
    zIndex: 100,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  thumbWrap: {
    borderRadius: 10,
    overflow: 'hidden',
    marginRight: 12,
    ...Shadows.subtle,
  },
  info: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    marginRight: 8,
  },
  titleText: {
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  artistText: {
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.60)',
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  nextBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    width: '100%',
  },
  progressFill: {
    height: 2.5,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 2,
  },
})

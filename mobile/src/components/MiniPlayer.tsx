import React, { useEffect, useRef } from 'react'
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
 * Modern Glassmorphic Floating MiniPlayer.
 * Features track artwork color tinting, clean controls, and a subtle glowing progress line.
 */
export function MiniPlayer({ onPress }: Props) {
  const insets = useSafeAreaInsets()
  const { queue, currentIndex, isPlaying, currentTime, togglePlayPause, playNext } =
    usePlayerStore()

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

  const progress = track.duration > 0 ? currentTime / track.duration : 0

  const translateY = mountAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  })
  const opacity = mountAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  })

  // Subtle color tint from track palette if available
  const tintColor = track.palette?.primary || Colors.accent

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

      {/* Elevated Dark Glass Surface Background */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: 'rgba(22, 22, 32, 0.97)',
          },
        ]}
      />



      <Pressable style={styles.container} onPress={onPress}>
        <View style={styles.thumbWrap}>
          <Thumbnail uri={track.thumbnail_url} size={42} radius={Radii.md} />
        </View>

        <View style={styles.info}>
          <Text size="sm" weight="semibold" numberOfLines={1} style={styles.title}>
            {track.title}
          </Text>
          <Text variant="secondary" size="xs" numberOfLines={1}>
            {track.channel}
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation()
              togglePlayPause()
            }}
            style={styles.playBtn}
            hitSlop={8}
          >
            <Animated.View style={{ opacity: iconOpacity }}>
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={22}
                color={Colors.accentInk}
              />
            </Animated.View>
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation()
              playNext()
            }}
            style={styles.nextBtn}
            hitSlop={8}
          >
            <MaterialIcons name="skip-next" size={24} color={Colors.textPrimary} />
          </Pressable>
        </View>
      </Pressable>

      {/* Glowing progress line at the bottom edge */}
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
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.sm,
    right: Spacing.sm,
    height: MINI_PLAYER_HEIGHT,
    borderRadius: 12,
    overflow: 'hidden',

    borderWidth: 1,
    backgroundColor: '#161622',
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.70,
    shadowRadius: 16,
    elevation: 14,

  },
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    gap: Spacing.sm,
  },
  thumbWrap: {
    ...Shadows.subtle,
  },
  info: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    letterSpacing: -0.2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    width: '100%',
  },
  progressFill: {
    height: 2,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 2,
  },
})

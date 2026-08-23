import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet, Easing } from 'react-native'
import { Colors, Radii, Spacing } from '../constants/theme'

/**
 * SkeletonRow — animated shimmer placeholder matching the real SongRow layout.
 *
 * Uses a horizontal translate sweep on a white gradient strip rather than
 * a simple opacity pulse, giving a proper "sheen" shimmer effect.
 *
 * Thumb size matches SongRow (56×56).
 */
export function SkeletonRow() {
  const shimmer = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    ).start()
    return () => shimmer.stopAnimation()
  }, [shimmer])

  // Base opacity breathes softly
  const bgOpacity = shimmer.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.20, 0.38, 0.20],
  })

  // Sheen sweeps across horizontally
  const shineTranslate = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-120, 320],
  })

  return (
    <Animated.View style={[styles.row, { opacity: bgOpacity }]}>
      {/* Thumbnail placeholder — 56×56 to match SongRow */}
      <View style={styles.thumb}>
        <Animated.View
          style={[styles.shine, { transform: [{ translateX: shineTranslate }] }]}
        />
      </View>

      <View style={styles.info}>
        <View style={styles.titleBar}>
          <Animated.View
            style={[styles.shine, { transform: [{ translateX: shineTranslate }] }]}
          />
        </View>
        <View style={styles.artistBar}>
          <Animated.View
            style={[styles.shine, { transform: [{ translateX: shineTranslate }] }]}
          />
        </View>
      </View>

      <View style={styles.duration}>
        <Animated.View
          style={[styles.shine, { transform: [{ translateX: shineTranslate }] }]}
        />
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2, // matches SongRow vertical padding
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  thumb: {
    width: 56,  // matches SongRow Thumbnail size
    height: 56,
    borderRadius: Radii.base,  // matches SongRow radius={Radii.base}
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  info: { flex: 1, gap: Spacing.xs + 2 },
  titleBar: {
    height: 14,
    width: '68%',
    borderRadius: Radii.xs,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  artistBar: {
    height: 11,
    width: '44%',
    borderRadius: Radii.xs,
    backgroundColor: 'rgba(255,255,255,0.09)',
    overflow: 'hidden',
  },
  duration: {
    width: 34,
    height: 11,
    borderRadius: Radii.xs,
    backgroundColor: 'rgba(255,255,255,0.09)',
    overflow: 'hidden',
  },
  // Moving sheen strip — a thin bright translucent bar sweeping across
  shine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 80,
    backgroundColor: 'rgba(255,255,255,0.14)',
    transform: [{ skewX: '-15deg' }],
  },
})

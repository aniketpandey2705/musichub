import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet } from 'react-native'
import { Colors, Radii, Spacing } from '../constants/theme'

export function SkeletonRow() {
  const opacity = useRef(new Animated.Value(0.4)).current

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 800, useNativeDriver: true }),
      ])
    ).start()
  }, [opacity])

  return (
    <Animated.View style={[styles.row, { opacity }]}>
      <View style={styles.thumb} />
      <View style={styles.lines}>
        <View style={[styles.line, { width: '70%' }]} />
        <View style={[styles.line, { width: '45%', marginTop: 6 }]} />
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: Colors.bgOverlay,
  },
  lines: { flex: 1 },
  line: {
    height: 10,
    borderRadius: Radii.sm,
    backgroundColor: Colors.bgOverlay,
  },
})

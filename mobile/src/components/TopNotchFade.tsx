import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'

interface Props {
  height?: number
}

/**
 * Top Notch & Status Bar Gradient Fade Overlay.
 * Ensures scrolling content smoothly fades into dark black before reaching the status bar / notch.
 */
export function TopNotchFade({ height }: Props) {
  const insets = useSafeAreaInsets()
  const fadeHeight = height ?? insets.top + 36

  return (
    <View style={[styles.container, { height: fadeHeight }]} pointerEvents="none">
      <LinearGradient
        colors={[
          '#000000',
          'rgba(0,0,0,0.95)',
          'rgba(0,0,0,0.75)',
          'rgba(0,0,0,0.40)',
          'rgba(0,0,0,0.0)',
        ]}
        locations={[0, 0.30, 0.60, 0.82, 1.0]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
  },
})

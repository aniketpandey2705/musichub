import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Image } from 'expo-image'
import { Colors, Radii } from '../constants/theme'

interface Props {
  uri?: string | null
  size?: number
  radius?: number
}

export function Thumbnail({ uri, size = 48, radius = Radii.thumb }: Props) {
  return (
    <View style={[styles.wrapper, { width: size, height: size, borderRadius: radius }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.placeholder, { borderRadius: radius }]} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    backgroundColor: Colors.bgElevated,
  },
  placeholder: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
})

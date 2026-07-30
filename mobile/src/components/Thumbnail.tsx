import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Image } from 'expo-image'
import { Colors, Radii } from '../constants/theme'
import { MaterialIcons } from '@expo/vector-icons'

interface Props {
  uri: string | null | undefined
  size?: number
  radius?: number
}

export function Thumbnail({ uri, size = 48, radius = Radii.base }: Props) {
  return (
    <View style={[styles.container, { width: size, height: size, borderRadius: radius }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: radius }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <MaterialIcons name="music-note" size={size * 0.5} color={Colors.textTertiary} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.bgOverlay,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
})

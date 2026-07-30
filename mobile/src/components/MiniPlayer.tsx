import React from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Pressable } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths } from '../constants/theme'
import { usePlayerStore } from '../stores/playerStore'
import { Thumbnail } from './Thumbnail'
import { Text } from './Text'
import { IconButton } from './IconButton'
import { NeoIconButton } from './NeoIconButton'
import { formatDuration } from '../utils/format'

export function MiniPlayer({ onPress }: { onPress: () => void }) {
  const { queue, currentIndex, isPlaying, currentTime, togglePlayPause, playNext } =
    usePlayerStore()

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  if (!track) return null

  const progress = track.duration > 0 ? currentTime / track.duration : 0

  return (
    <View style={styles.wrapper}>
      {/* Progress bar at top */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <Pressable
        style={styles.container}
        onPress={onPress}
      >
        <Thumbnail uri={track.thumbnail_url} size={44} />

        <View style={styles.info}>
          <Text size="sm" weight="medium" numberOfLines={1}>
            {track.title}
          </Text>
          <Text variant="tertiary" size="xs" numberOfLines={1}>
            {track.channel}
          </Text>
        </View>

        <View style={styles.controls}>
          <NeoIconButton 
            icon={isPlaying ? 'pause' : 'play-arrow'} 
            color={Colors.accent} 
            onPress={() => togglePlayPause()} 
            size={40}
          />
          <IconButton onPress={() => playNext()}>
            <MaterialIcons name="skip-next" size={28} color={Colors.textPrimary} />
          </IconButton>
        </View>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: TAB_BAR_HEIGHT,
    height: MINI_PLAYER_HEIGHT,
    backgroundColor: Colors.white,
    borderTopWidth: 3,
    borderColor: Colors.black,
    zIndex: 100,
  },
  progressTrack: {
    height: 6,
    backgroundColor: Colors.white,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  progressFill: {
    height: 6,
    backgroundColor: Colors.accent,
    borderRightWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
})

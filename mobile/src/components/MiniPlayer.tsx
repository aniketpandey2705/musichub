import React from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT } from '../constants/theme'
import { usePlayerStore } from '../stores/playerStore'
import { Thumbnail } from './Thumbnail'
import { Text } from './Text'
import { IconButton } from './IconButton'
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

      <TouchableOpacity
        style={styles.container}
        onPress={onPress}
        activeOpacity={0.9}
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
          <IconButton onPress={() => togglePlayPause()}>
            <MaterialIcons
              name={isPlaying ? 'pause' : 'play-arrow'}
              size={28}
              color={Colors.textPrimary}
            />
          </IconButton>
          <IconButton onPress={() => playNext()}>
            <MaterialIcons name="skip-next" size={24} color={Colors.textSecondary} />
          </IconButton>
        </View>
      </TouchableOpacity>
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
    backgroundColor: Colors.bgElevated,
    borderTopWidth: 1,
    borderColor: Colors.borderDefault,
    zIndex: 100,
  },
  progressTrack: {
    height: 2,
    backgroundColor: Colors.borderSubtle,
  },
  progressFill: {
    height: 2,
    backgroundColor: Colors.accent,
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

import React, { useCallback } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Colors,
  Spacing,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  getBottomPad,
} from '../constants/theme'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { useFavoritesList } from '../hooks/useFavorites'
import { usePlayerStore } from '../stores/playerStore'

/** GET /favorites, DELETE /favorites/{video_id} */
export function FavoritesScreen() {
  const insets = useSafeAreaInsets()
  const { data: favorites = [], isLoading, refetch } = useFavoritesList()
  const currentTrack = usePlayerStore((s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null))
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack)

  useFocusEffect(
    useCallback(() => { refetch() }, [refetch])
  )

  if (isLoading) {
    return (
      <FlatList
        data={Array.from({ length: 6 })}
        keyExtractor={(_, i) => String(i)}
        renderItem={() => <SkeletonRow />}
        style={[styles.root, { paddingTop: insets.top }]}
        contentContainerStyle={{ paddingBottom: bottomPad }}
      />
    )
  }

  if (favorites.length === 0) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="favorite-border"
          title="No liked songs yet"
          subtitle="Tap the heart on any song to save it here"
        />
      </View>
    )
  }

  return (
    <FlatList
      style={[styles.root, { paddingTop: insets.top }]}
      data={favorites}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <SongRow
          song={{
            video_id: item.video_id,
            title: item.title,
            channel: item.channel,
            thumbnail_url: item.thumbnail_url,
            duration: item.duration,
          }}
          isCurrent={currentTrack?.video_id === item.video_id}
        />
      )}
      contentContainerStyle={{ paddingBottom: bottomPad }}
    />
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
})

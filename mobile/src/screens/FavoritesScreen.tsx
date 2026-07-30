import React, { useCallback } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Colors, Spacing, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT } from '../constants/theme'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Text } from '../components/Text'
import { useFavoritesList } from '../hooks/useFavorites'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { historyApi } from '../api/history'

export function FavoritesScreen() {
  const insets = useSafeAreaInsets()
  const { data: favorites = [], isLoading, refetch } = useFavoritesList()
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  useFocusEffect(
    useCallback(() => {
      refetch()
    }, [refetch])
  )

  if (isLoading) {
    return (
      <FlatList
        data={Array.from({ length: 6 })}
        keyExtractor={(_, i) => String(i)}
        renderItem={() => <SkeletonRow />}
        style={styles.root}
        contentContainerStyle={{ paddingBottom: bottomPad }}
      />
    )
  }

  if (favorites.length === 0) {
    return (
      <EmptyState
        icon="favorite-border"
        title="No favorites yet"
        subtitle="Tap the heart icon on any song to add it here"
      />
    )
  }

  return (
    <FlatList
      style={styles.root}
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

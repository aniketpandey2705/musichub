import React from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, getBottomPad } from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { historyApi } from '../api/history'
import { usePlayerStore } from '../stores/playerStore'

export function MadeForYouScreen() {
  const insets = useSafeAreaInsets()
  const { queue, currentIndex, playTrack, addToQueue } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.lg

  const { data: songs = [], isLoading, error } = useQuery({
    queryKey: ['made-for-you'],
    queryFn: () => historyApi.getTopListening(50),
    staleTime: 30_000,
  })

  const playList = async (list: any[]) => {
    if (!list.length) return
    const first = list[0]
    await playTrack({
      video_id: first.video_id,
      title: first.title,
      channel: first.channel,
      thumbnail_url: first.thumbnail_url,
      duration: Number(first.duration) || 0,
    })
    for (let i = 1; i < list.length; i++) {
      const s = list[i]
      addToQueue({
        video_id: s.video_id,
        title: s.title,
        channel: s.channel,
        thumbnail_url: s.thumbnail_url,
        duration: Number(s.duration) || 0,
      })
    }
  }

  const handleShuffle = () => {
    if (!songs.length) return
    const shuffled = [...songs].sort(() => Math.random() - 0.5)
    playList(shuffled)
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text size="sm" variant="tertiary">
          A personalized collection of your top 50 most played tracks.
        </Text>
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.playBtn, !songs.length && styles.disabled]}
            disabled={!songs.length}
            onPress={() => playList(songs)}
          >
            <MaterialIcons name="play-arrow" size={20} color={Colors.accentInk} />
            <Text size="sm" weight="bold" style={{ color: Colors.accentInk }}>
              Play
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shuffleBtn, !songs.length && styles.disabled]}
            disabled={!songs.length}
            onPress={handleShuffle}
          >
            <MaterialIcons name="shuffle" size={18} color={Colors.textPrimary} />
            <Text size="sm" weight="semibold">
              Shuffle
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading ? (
        <View>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : error ? (
        <EmptyState
          icon="star-outline"
          title="Failed to load playlist"
          subtitle={(error as Error).message}
        />
      ) : songs.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title="No listening history yet"
          subtitle="Play songs to build your personalized Made for You mix."
        />
      ) : (
        <FlatList
          data={songs}
          keyExtractor={(item: any, idx) => `${item.video_id}-${idx}`}
          contentContainerStyle={{ paddingBottom: bottomPad }}
          renderItem={({ item }: { item: any }) => (
            <SongRow
              song={{
                video_id: item.video_id,
                title: item.title,
                channel: item.channel,
                thumbnail_url: item.thumbnail_url,
                duration: Number(item.duration) || 0,
              }}
              isCurrent={currentTrack?.video_id === item.video_id}
            />
          )}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.base,
    gap: Spacing.base,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  disabled: { opacity: 0.45 },
})

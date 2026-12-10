import React from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, getBottomPad } from '../constants/theme'
import { Text } from '../components/Text'
import { EmptyState } from '../components/EmptyState'
import { historyApi } from '../api/history'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'TopArtists'>

export function TopArtistsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const currentTrack = usePlayerStore((s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null))
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.lg

  const { data: artists = [], isLoading } = useQuery({
    queryKey: ['top-artists', 50],
    queryFn: () => historyApi.getTopArtists(50),
    staleTime: 30_000,
  })

  return (
    <View style={styles.root}>
      {isLoading ? (
        <View style={styles.grid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View key={i} style={styles.skeletonCard}>
              <View style={styles.skeletonCircle} />
              <View style={styles.skeletonLine} />
            </View>
          ))}
        </View>
      ) : artists.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No top artists yet"
          subtitle="Keep listening to your favorite songs and the artists you play most will appear here."
        />
      ) : (
        <FlatList
          data={artists}
          numColumns={2}
          keyExtractor={(item: any) => item.artist}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad }]}
          columnWrapperStyle={styles.columnWrap}
          renderItem={({ item, index }: { item: any; index: number }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Search', { initialQuery: item.artist })}
            >
              <View style={styles.avatarWrap}>
                {item.thumbnail_url ? (
                  <Image
                    source={{ uri: item.thumbnail_url }}
                    style={styles.avatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.avatarFallback}>
                    <MaterialIcons name="person" size={40} color={Colors.textTertiary} />
                  </View>
                )}
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>#{index + 1}</Text>
                </View>
              </View>
              <Text size="sm" weight="bold" numberOfLines={1} style={styles.artistName}>
                {item.artist}
              </Text>
              <Text size="xs" variant="tertiary">
                {item.play_count} {item.play_count === 1 ? 'play' : 'plays'}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  listContent: { padding: Spacing.base, gap: Spacing.lg },
  columnWrap: { gap: Spacing.base },
  card: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  avatarWrap: {
    width: 124,
    height: 124,
    borderRadius: 62,
    overflow: 'hidden',
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    marginBottom: Spacing.sm,
  },
  avatar: { width: '100%', height: '100%' },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: Colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  rankText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.accentInk,
  },
  artistName: {
    textAlign: 'center',
    marginBottom: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: Spacing.base,
    gap: Spacing.base,
  },
  skeletonCard: {
    width: '46%',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  skeletonCircle: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: Colors.bgElevated,
  },
  skeletonLine: {
    width: 80,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.bgElevated,
  },
})

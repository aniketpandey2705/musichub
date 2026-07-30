import React, { useCallback } from 'react'
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { Colors, Spacing, Radii, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths, Shadows } from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Thumbnail } from '../components/Thumbnail'
import { historyApi } from '../api/history'
import { favoritesApi } from '../api/favorites'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { formatDuration } from '../utils/format'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'Home'>

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const user = useAuthStore((s) => s.user)
  const { queue, currentIndex } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  const {
    data: recentPlays,
    isLoading: playsLoading,
    refetch: refetchPlays,
  } = useQuery({
    queryKey: ['home-plays'],
    queryFn: () => historyApi.getPlays(10),
    enabled: !!user,
    staleTime: 30_000,
  })

  const {
    data: favorites,
    isLoading: favsLoading,
    refetch: refetchFavs,
  } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: !!user,
    staleTime: 30_000,
  })

  const isRefreshing = false
  const onRefresh = useCallback(async () => {
    await Promise.all([refetchPlays(), refetchFavs()])
  }, [refetchPlays, refetchFavs])

  useFocusEffect(
    useCallback(() => {
      onRefresh()
    }, [onRefresh])
  )

  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.base, paddingBottom: bottomPad }]}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text size="xl" weight="bold">MusicHub</Text>
          <Text variant="tertiary" size="xs">
            {user ? `Hey, ${user.email.split('@')[0]}` : 'Welcome back'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Search')} style={styles.searchBtn}>
          <MaterialIcons name="search" size={24} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Quick search pill */}
      <TouchableOpacity
        style={styles.searchPill}
        onPress={() => navigation.navigate('Search')}
        activeOpacity={0.8}
      >
        <MaterialIcons name="search" size={18} color={Colors.textTertiary} />
        <Text variant="tertiary" size="sm">Search for songs, artists…</Text>
      </TouchableOpacity>

      {/* Recently played */}
      {(playsLoading || (recentPlays && recentPlays.length > 0)) && (
        <Section title="Recently played">
          {playsLoading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
            : recentPlays!.map((item) => (
                <SongRow
                  key={item.id}
                  song={{
                    video_id: item.video_id,
                    title: item.title,
                    channel: item.channel,
                    thumbnail_url: item.thumbnail_url,
                    duration: item.duration,
                  }}
                  isCurrent={currentTrack?.video_id === item.video_id}
                />
              ))}
        </Section>
      )}

      {/* Favorites */}
      {(favsLoading || (favorites && favorites.length > 0)) && (
        <Section
          title="Favorites"
          onSeeAll={() => navigation.navigate('LibraryTab', { screen: 'Favorites' })}
        >
          {favsLoading
            ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} />)
            : favorites!.slice(0, 5).map((item) => (
                <SongRow
                  key={item.id}
                  song={{
                    video_id: item.video_id,
                    title: item.title,
                    channel: item.channel,
                    thumbnail_url: item.thumbnail_url,
                    duration: item.duration,
                  }}
                  isCurrent={currentTrack?.video_id === item.video_id}
                />
              ))}
        </Section>
      )}

      {!playsLoading && !favsLoading &&
        (!recentPlays || recentPlays.length === 0) &&
        (!favorites || favorites.length === 0) && (
          <EmptyState
            icon="music-note"
            title="Nothing here yet"
            subtitle="Search for a song to start listening"
          />
        )}
    </ScrollView>
  )
}

function Section({
  title,
  children,
  onSeeAll,
}: {
  title: string
  children: React.ReactNode
  onSeeAll?: () => void
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text weight="semibold">{title}</Text>
        {onSeeAll && (
          <TouchableOpacity onPress={onSeeAll}>
            <Text size="xs" style={{ color: Colors.accent }}>See all</Text>
          </TouchableOpacity>
        )}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { paddingHorizontal: 0 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    marginBottom: Spacing.base,
  },
  searchBtn: { padding: Spacing.xs },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.base,
    backgroundColor: Colors.white,
    borderRadius: Radii.xl,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.xl,
  },
  section: { marginBottom: Spacing.xl },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    marginBottom: Spacing.xs,
  },
})

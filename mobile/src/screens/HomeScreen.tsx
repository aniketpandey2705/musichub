import React, { useCallback, useState } from 'react'
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  FlatList,
  Pressable,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import {
  Colors,
  Spacing,
  Radii,
  FontSizes,
  Shadows,
  getBottomPad,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Thumbnail } from '../components/Thumbnail'
import { Button } from '../components/Button'
import { historyApi } from '../api/history'
import { favoritesApi } from '../api/favorites'
import { searchApi } from '../api/search'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import { TopNotchFade } from '../components/TopNotchFade'

type Props = NativeStackScreenProps<any, 'Home'>

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const [activeFilter, setActiveFilter] = useState('All')
  const user = useAuthStore((s) => s.user)
  const { queue, currentIndex, playTrack, addToQueue } = usePlayerStore()

  const {
    data: featuredMix,
    isLoading: mixLoading,
    refetch: refetchMix,
  } = useQuery({
    queryKey: ['featured-mix'],
    queryFn: searchApi.getFeaturedMix,
    staleTime: 60_000,
  })

  const {
    data: recentPlays,
    isLoading: playsLoading,
    refetch: refetchPlays,
  } = useQuery({
    queryKey: ['home-plays'],
    queryFn: () => historyApi.getPlays(12),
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

  const handlePlayFeaturedMix = async () => {
    if (!featuredMix?.tracks || featuredMix.tracks.length === 0) {
      navigation.navigate('Search')
      return
    }
    const first = featuredMix.tracks[0]
    await playTrack({
      video_id: first.id ?? first.video_id,
      title: first.title,
      channel: first.channel ?? first.artist_name,
      thumbnail_url: first.thumbnail_url,
      duration: first.duration,
    })
    for (let i = 1; i < featuredMix.tracks.length; i++) {
      const t = featuredMix.tracks[i]
      addToQueue({
        video_id: t.id ?? t.video_id,
        title: t.title,
        channel: t.channel ?? t.artist_name,
        thumbnail_url: t.thumbnail_url,
        duration: t.duration,
      })
    }
  }


  const [isRefreshing, setIsRefreshing] = useState(false)

  // Manual pull-to-refresh gesture by user
  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true)
    await Promise.all([refetchPlays(), refetchFavs(), refetchMix()])
    setIsRefreshing(false)
  }, [refetchPlays, refetchFavs, refetchMix])

  // Silent background data refetch on screen focus
  useFocusEffect(
    useCallback(() => {
      refetchPlays()
      refetchFavs()
      refetchMix()
    }, [refetchPlays, refetchFavs, refetchMix])
  )


  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.lg
  const displayName = user?.email?.split('@')[0] ?? 'Music Lover'

  // Time-of-day greeting
  const hour = new Date().getHours()
  const greetingText =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const hasRecentPlays = !playsLoading && recentPlays && recentPlays.length > 0
  const hasFavorites = !favsLoading && favorites && favorites.length > 0
  const isEmpty = !playsLoading && !favsLoading && !hasRecentPlays && !hasFavorites

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bgBase }}>
      <TopNotchFade />
      <ScrollView
        style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.sm, paddingBottom: bottomPad },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleManualRefresh}
          tintColor={Colors.accent}
          colors={[Colors.accent]}
        />

      }
    >
      {/* ── Top Header ────────────────────────────────────────────────── */}
      <View style={styles.topHeader}>
        <View style={styles.userWrap}>
          <View style={styles.greetingWrap}>
            <Text size="xs" variant="tertiary" style={styles.greetingTag}>
              {greetingText}
            </Text>
            <Text size="lg" weight="bold" numberOfLines={1}>
              {displayName}
            </Text>
          </View>
        </View>



        <View style={styles.topActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Search')}
            style={styles.circleBtn}
            hitSlop={8}
          >
            <MaterialIcons name="search" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('SettingsTab')}
            style={styles.circleBtn}
            hitSlop={8}
          >
            <MaterialIcons name="settings" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Category Pills ────────────────────────────────────────────── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsContainer}
      >
        {['All', 'Trending', 'Chill', 'Workout', 'Focus'].map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[styles.pill, activeFilter === filter && styles.pillActive]}
            onPress={() => setActiveFilter(filter)}
            activeOpacity={0.8}
          >
            <Text
              size="xs"
              weight="semibold"
              style={{
                color: activeFilter === filter ? Colors.accentInk : Colors.textPrimary,
              }}
            >
              {filter}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Hero Featured Card ────────────────────────────────────────── */}
      <FeaturedCard mix={featuredMix} onPlayPress={handlePlayFeaturedMix} />


      {/* ── Recently Played (Horizontal Cards) ────────────────────────── */}
      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeader}>
          <Text size="lg" weight="bold">
            Recently Played
          </Text>
          {hasRecentPlays && (
            <TouchableOpacity onPress={() => navigation.navigate('LibraryTab')}>
              <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
                See all
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {playsLoading ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {Array.from({ length: 4 }).map((_, i) => (
              <View key={i} style={styles.cardSkeleton} />
            ))}
          </ScrollView>
        ) : hasRecentPlays ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}
          >
            {recentPlays!.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.recentCard}
                activeOpacity={0.8}
                onPress={() =>
                  playTrack({
                    video_id: item.video_id,
                    title: item.title,
                    channel: item.channel,
                    thumbnail_url: item.thumbnail_url,
                    duration: item.duration,
                  })
                }
              >
                <View style={styles.cardImageWrap}>
                  <Image
                    source={{ uri: item.thumbnail_url }}
                    style={styles.cardImage}
                    contentFit="cover"
                  />
                  {currentTrack?.video_id === item.video_id && (
                    <View style={styles.playingOverlay}>
                      <MaterialIcons name="equalizer" size={24} color={Colors.accent} />
                    </View>
                  )}
                </View>
                <Text size="sm" weight="semibold" numberOfLines={1} style={styles.cardTitle}>
                  {item.title}
                </Text>
                <Text size="xs" variant="tertiary" numberOfLines={1}>
                  {item.channel}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <Text variant="tertiary" size="sm" style={styles.emptyHint}>
            Songs you play will appear here
          </Text>
        )}
      </View>

      {/* ── Favorites Section ─────────────────────────────────────────── */}
      {(favsLoading || hasFavorites) && (
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text size="lg" weight="bold">
              Your Favorites
            </Text>
            {hasFavorites && (
              <TouchableOpacity
                onPress={() => navigation.navigate('LibraryTab', { screen: 'Favorites' })}
              >
                <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
                  See all
                </Text>
              </TouchableOpacity>
            )}
          </View>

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
        </View>
      )}

      {/* ── Empty State ───────────────────────────────────────────────── */}
      {isEmpty && (
        <EmptyState
          icon="music-note"
          title="Welcome to MusicHub"
          subtitle="Search & play any track to generate your personalized home screen"
          action={
            <Button
              label="Explore Music"
              variant="primary"
              onPress={() => navigation.navigate('Search')}
            />

          }
        />
      )}
    </ScrollView>
    </View>
  )
}

// ─── Featured Hero Banner ──────────────────────────────────────────────────────

function FeaturedCard({ mix, onPlayPress }: { mix?: any; onPlayPress: () => void }) {
  const thumbnail =
    mix?.tracks?.[0]?.thumbnail_url ??
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&q=80'
  const title = mix?.title ?? 'Weekly Featured Mix'
  const subtitle = mix?.tracks?.length
    ? `${mix.tracks.length} Curated Hits • ${mix.tracks[0]?.title || ''}`
    : 'Top chart hits & curated weekly discoveries'

  return (
    <TouchableOpacity
      style={styles.heroCard}
      onPress={onPlayPress}
      activeOpacity={0.9}
    >
      <Image
        source={{ uri: thumbnail }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <View style={styles.heroOverlay} />

      <View style={styles.heroContent}>
        <View style={styles.heroBadge}>
          <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
            FEATURED MIX
          </Text>
        </View>

        <Text size="2xl" weight="extrabold" style={styles.heroTitle}>
          {title}
        </Text>
        <Text size="xs" variant="secondary" numberOfLines={1} style={styles.heroSubtitle}>
          {subtitle}
        </Text>

        <View style={styles.heroPlayBtn}>
          <MaterialIcons name="play-arrow" size={24} color={Colors.accentInk} />
          <Text size="xs" weight="bold" style={{ color: Colors.accentInk }}>
            Play Now
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}


// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { gap: Spacing.lg },

  // Top Header
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
  },
  userWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: Colors.accent,
  },
  greetingWrap: {
    justifyContent: 'center',
  },
  greetingTag: {
    letterSpacing: 0.2,
  },
  topActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },

  // Category Pills
  pillsContainer: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.xs,
  },
  pill: {
    paddingHorizontal: Spacing.base,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  pillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },

  // Featured Hero Card
  heroCard: {
    marginHorizontal: Spacing.base,
    height: 170,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    ...Shadows.card,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 10, 18, 0.55)',
  },
  heroContent: {
    padding: Spacing.base,
    gap: 4,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(198,241,53,0.3)',
  },
  heroTitle: {
    color: Colors.white,
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 4,
  },
  heroPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.base,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    gap: 4,
  },

  // Sections & Cards
  sectionContainer: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
  },
  horizontalList: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  recentCard: {
    width: 130,
    gap: 4,
  },
  cardImageWrap: {
    width: 130,
    height: 130,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: Colors.bgSurface,
    ...Shadows.subtle,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  playingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    marginTop: 4,
  },
  cardSkeleton: {
    width: 130,
    height: 130,
    borderRadius: Radii.lg,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  emptyHint: {
    paddingHorizontal: Spacing.base,
  },
})

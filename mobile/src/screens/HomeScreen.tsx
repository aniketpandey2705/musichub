import React, { useCallback, useState } from 'react'
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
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
  Shadows,
  getBottomPad,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { TopNotchFade } from '../components/TopNotchFade'
import { historyApi } from '../api/history'
import { favoritesApi } from '../api/favorites'
import { searchApi } from '../api/search'
import { usePlaylists } from '../hooks/usePlaylists'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const HEADER_QUOTES = [
  'Music is memory wearing a disguise.',
  'Somewhere between two notes, I disappear.',
  'Silence is just music holding its breath.',
  'A song can remember what you forgot.',
  'Every melody is a place I have never been.',
  'Noise becomes meaning when the heart gets involved.',
  'Music is time learning how to echo.',
  'Music turns seconds into somewhere.',
]

const QUICK_SEARCHES = [
  'Lo-fi hip hop',
  'Tame Impala',
  'Jazz classics',
  'Post Malone',
  'Acoustic covers',
  'Deep house',
]

type Props = NativeStackScreenProps<any, 'Home'>

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const user = useAuthStore((s) => s.user)
  const { queue, currentIndex, playTrack, addToQueue } = usePlayerStore()
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [isGeneratingMix, setIsGeneratingMix] = useState(false)

  const {
    data: featuredMix,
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

  const { data: topListening = [], refetch: refetchTop } = useQuery({
    queryKey: ['top-listening'],
    queryFn: () => historyApi.getTopListening(20),
    enabled: !!user,
    staleTime: 30_000,
  })

  const { data: topArtists = [], refetch: refetchArtists } = useQuery({
    queryKey: ['top-artists', 10],
    queryFn: () => historyApi.getTopArtists(10),
    enabled: !!user,
    staleTime: 30_000,
  })

  const { playlists } = usePlaylists()

  const playSongList = async (tracks: any[]) => {
    if (!tracks || tracks.length === 0) return
    const first = tracks[0]
    await playTrack({
      video_id: first.video_id ?? first.id,
      title: first.title,
      channel: first.channel ?? first.artist_name ?? '',
      thumbnail_url: first.thumbnail_url,
      duration: first.duration ?? 0,
    })
    for (let i = 1; i < tracks.length; i++) {
      const t = tracks[i]
      addToQueue({
        video_id: t.video_id ?? t.id,
        title: t.title,
        channel: t.channel ?? t.artist_name ?? '',
        thumbnail_url: t.thumbnail_url,
        duration: t.duration ?? 0,
      })
    }
  }

  const handlePlayFeaturedMix = async () => {
    if (!featuredMix?.tracks || featuredMix.tracks.length === 0) {
      navigation.navigate('Search')
      return
    }
    await playSongList(featuredMix.tracks)
  }

  const handlePlaySmartRadio = async () => {
    if (!topListening?.length || isGeneratingMix) return
    try {
      setIsGeneratingMix(true)
      const res = await searchApi.recommend(topListening[0].video_id, 30)
      if (res?.tracks?.length) {
        await playSongList(res.tracks)
      }
    } finally {
      setIsGeneratingMix(false)
    }
  }

  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true)
    await Promise.all([refetchPlays(), refetchFavs(), refetchMix(), refetchTop(), refetchArtists()])
    setIsRefreshing(false)
  }, [refetchPlays, refetchFavs, refetchMix, refetchTop, refetchArtists])

  useFocusEffect(
    useCallback(() => {
      refetchPlays()
      refetchFavs()
      refetchMix()
      refetchTop()
      refetchArtists()
    }, [refetchPlays, refetchFavs, refetchMix, refetchTop, refetchArtists])
  )

  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.lg
  const displayName = user?.name || user?.username || user?.email?.split('@')[0] || 'Music Lover'
  const initials = displayName.slice(0, 1).toUpperCase()

  const hour = new Date().getHours()
  const greetingText =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const todayStr = new Date()
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase()

  const hasRecentPlays = !playsLoading && recentPlays && recentPlays.length > 0
  const hasFavorites = !favsLoading && favorites && favorites.length > 0
  const isEmpty = !playsLoading && !favsLoading && !hasRecentPlays && !hasFavorites

  const heroThumbnail =
    featuredMix?.tracks?.[0]?.thumbnail_url ??
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&q=80'
  const heroTitle = featuredMix?.title ?? 'Weekly Featured Mix'
  const heroSubtitle = featuredMix?.tracks?.length
    ? `${featuredMix.tracks.length} Curated Hits · ${featuredMix.tracks[0]?.title || ''}`
    : 'Top chart hits & curated weekly discoveries'

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bgBase }}>
      <TopNotchFade />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.base, paddingBottom: bottomPad },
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
        {/* ── Web-Style Header: Date eyebrow + Greeting + Quote + Profile Avatar ── */}
        <View style={styles.topHeader}>
          <View style={styles.headerTextCol}>
            <Text style={styles.dateEyebrow}>{todayStr}</Text>
            <Text style={styles.greetingHeading} numberOfLines={2}>
              {greetingText},{' '}
              <Text style={styles.greetingName}>{displayName}</Text>
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setQuoteIdx((i) => (i + 1) % HEADER_QUOTES.length)}
            >
              <Text style={styles.quoteText}>"{HEADER_QUOTES[quoteIdx]}"</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('SettingsTab')}
            style={styles.profileBtn}
            activeOpacity={0.8}
          >
            <Text style={styles.profileInitial}>{initials}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Fake Search Bar (matches web Home.tsx) ─────────────────── */}
        <TouchableOpacity
          style={styles.fakeSearchBar}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Search')}
        >
          <MaterialIcons name="search" size={20} color={Colors.textTertiary} />
          <Text style={styles.fakeSearchText}>
            Search for songs, artists, albums...
          </Text>
        </TouchableOpacity>

        {/* ── Hero Floating Portrait Cards (Apple Music / Web style) ───── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.heroCarousel}
        >
          {/* 1. Featured Mix Card */}
          <View style={styles.heroSlot}>
            <Text style={styles.heroSlotLabel}>Featured Mix</Text>
            <TouchableOpacity
              style={styles.heroPortraitCard}
              activeOpacity={0.9}
              onPress={handlePlayFeaturedMix}
            >
              <Image
                source={{ uri: heroThumbnail }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <View style={styles.audixelBadge}>
                <Text style={styles.audixelBadgeText}>♪ Audixel</Text>
              </View>
              <View style={styles.heroCardPanel}>
                <Text style={styles.heroCardTitle} numberOfLines={1}>
                  {heroTitle}
                </Text>
                <Text style={styles.heroCardSub} numberOfLines={2}>
                  {heroSubtitle}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* 2. Top Listening ("Made for You") Card */}
          {topListening.length > 0 && (
            <View style={styles.heroSlot}>
              <Text style={styles.heroSlotLabel}>Made for You</Text>
              <TouchableOpacity
                style={styles.heroPortraitCard}
                activeOpacity={0.9}
                onPress={() => navigation.navigate('LibraryTab', { screen: 'MadeForYou' })}
              >
                <Image
                  source={{ uri: topListening[0]?.thumbnail_url }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View style={styles.audixelBadge}>
                  <Text style={styles.audixelBadgeText}>♪ Audixel</Text>
                </View>
                <View style={styles.heroCardPanel}>
                  <Text style={styles.heroCardTitle} numberOfLines={1}>
                    Top Listening
                  </Text>
                  <Text style={styles.heroCardSub} numberOfLines={2}>
                    Your most played tracks
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* 3. Smart Radio ("Recommended") Card */}
          {topListening.length > 0 && (
            <View style={styles.heroSlot}>
              <Text style={styles.heroSlotLabel}>Recommended</Text>
              <TouchableOpacity
                style={styles.heroPortraitCard}
                activeOpacity={0.9}
                onPress={handlePlaySmartRadio}
              >
                <Image
                  source={{ uri: topListening[0]?.thumbnail_url }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View style={styles.audixelBadge}>
                  <Text style={styles.audixelBadgeText}>♪ Audixel</Text>
                </View>
                <View style={styles.heroCardPanel}>
                  <Text style={styles.heroCardTitle} numberOfLines={1}>
                    Smart Radio
                  </Text>
                  <Text style={styles.heroCardSub} numberOfLines={2}>
                    {isGeneratingMix ? 'Generating your mix...' : `Based on ${topListening[0].title}`}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* 4. User Playlist Cards */}
          {playlists.map((pl) => (
            <View key={pl.id} style={styles.heroSlot}>
              <Text style={styles.heroSlotLabel}>Playlist</Text>
              <TouchableOpacity
                style={styles.heroPortraitCard}
                activeOpacity={0.9}
                onPress={() =>
                  navigation.navigate('LibraryTab', {
                    screen: 'PlaylistDetail',
                    params: { playlistId: pl.id, title: pl.title },
                  })
                }
              >
                {pl.songs?.[0]?.thumbnail_url ? (
                  <Image
                    source={{ uri: pl.songs[0].thumbnail_url }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.heroEmptyBg}>
                    <MaterialIcons name="queue-music" size={44} color="rgba(255,255,255,0.18)" />
                  </View>
                )}
                <View style={styles.audixelBadge}>
                  <Text style={styles.audixelBadgeText}>♪ Audixel</Text>
                </View>
                <View style={styles.heroCardPanel}>
                  <Text style={styles.heroCardTitle} numberOfLines={1}>
                    {pl.title}
                  </Text>
                  <Text style={styles.heroCardSub} numberOfLines={2}>
                    {pl.songs?.length || 0} track{pl.songs?.length !== 1 ? 's' : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        {/* ── Recently Played (Horizontal 140x140 cards) ──────────────── */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text size="lg" weight="bold">
              Recently Played
            </Text>
            {hasRecentPlays && (
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => navigation.navigate('LibraryTab', { screen: 'History' })}
              >
                <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
                  See all
                </Text>
                <MaterialIcons name="chevron-right" size={16} color={Colors.accent} />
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

        {/* ── Your Top Artists (Horizontal Circular Cards) ──────────────── */}
        {topArtists.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text size="lg" weight="bold">
                Your Top Artists
              </Text>
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => navigation.navigate('LibraryTab', { screen: 'TopArtists' })}
              >
                <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
                  See all
                </Text>
                <MaterialIcons name="chevron-right" size={16} color={Colors.accent} />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            >
              {topArtists.map((artist: any) => (
                <TouchableOpacity
                  key={artist.artist}
                  style={styles.artistCard}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Search', { initialQuery: artist.artist })}
                >
                  <View style={styles.artistAvatarWrap}>
                    {artist.thumbnail_url ? (
                      <Image
                        source={{ uri: artist.thumbnail_url }}
                        style={styles.cardImage}
                        contentFit="cover"
                      />
                    ) : (
                      <MaterialIcons name="person" size={36} color={Colors.textTertiary} />
                    )}
                  </View>
                  <Text size="xs" weight="semibold" numberOfLines={1} style={styles.artistName}>
                    {artist.artist}
                  </Text>
                  <Text size="xs" variant="tertiary" numberOfLines={1}>
                    {artist.play_count} {artist.play_count === 1 ? 'play' : 'plays'}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Favorites Section ─────────────────────────────────────────── */}
        {(favsLoading || hasFavorites) && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text size="lg" weight="bold">
                Your Favorites
              </Text>
              {hasFavorites && (
                <TouchableOpacity
                  style={styles.seeAllBtn}
                  onPress={() => navigation.navigate('LibraryTab', { screen: 'Favorites' })}
                >
                  <Text size="xs" weight="semibold" style={{ color: Colors.accent }}>
                    See all
                  </Text>
                  <MaterialIcons name="chevron-right" size={16} color={Colors.accent} />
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

        {/* ── Quick Search Chips ────────────────────────────────────────── */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text size="lg" weight="bold">
              Quick Search
            </Text>
          </View>
          <View style={styles.quickSearchWrap}>
            {QUICK_SEARCHES.map((q) => (
              <TouchableOpacity
                key={q}
                style={styles.quickPill}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Search', { initialQuery: q })}
              >
                <MaterialIcons name="music-note" size={13} color={Colors.accent} />
                <Text size="xs" weight="semibold">
                  {q}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Empty State ───────────────────────────────────────────────── */}
        {isEmpty && (
          <EmptyState
            icon="music-note"
            title="Welcome to Audixel"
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { gap: Spacing.lg },

  // Web-style Top Header
  topHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  dateEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.accent,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  greetingHeading: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  greetingName: {
    fontSize: 28,
    fontWeight: '800',
    color: 'rgba(240,240,245,0.50)',
  },
  quoteText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(240,240,245,0.58)',
    marginTop: 6,
  },
  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.glassBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  profileInitial: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },

  // Fake Search Bar
  fakeSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: Spacing.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  fakeSearchText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textTertiary,
  },

  // Hero Portrait Carousel (Apple Music / Web style)
  heroCarousel: {
    paddingHorizontal: Spacing.base,
    gap: 16,
  },
  heroSlot: {
    gap: 8,
  },
  heroSlotLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.42)',
    paddingLeft: 2,
  },
  heroPortraitCard: {
    width: 185,
    height: 250,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: Colors.cardEmptyBg,
    ...Shadows.card,
  },
  heroEmptyBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.cardEmptyBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audixelBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
  },
  audixelBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroCardPanel: {
    padding: 13,
    backgroundColor: Colors.cardPanelBg,
    borderTopWidth: 1,
    borderTopColor: Colors.glassBorder,
  },
  heroCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroCardSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.58)',
    marginTop: 3,
    lineHeight: 15,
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
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  horizontalList: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm + 4,
  },
  recentCard: {
    width: 140,
    gap: 4,
  },
  cardImageWrap: {
    width: 140,
    height: 140,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: Colors.bgSurface,
    ...Shadows.subtle,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  playingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    marginTop: 4,
  },
  cardSkeleton: {
    width: 140,
    height: 140,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  emptyHint: {
    paddingHorizontal: Spacing.base,
  },
  artistCard: {
    width: 108,
    alignItems: 'center',
    gap: 4,
  },
  artistAvatarWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  artistName: {
    textAlign: 'center',
  },
  quickSearchWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.sm,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
})

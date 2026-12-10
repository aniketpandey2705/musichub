import React, { useState } from 'react'
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  FlatList,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import {
  Colors,
  Spacing,
  Radii,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  FontWeights,
  getBottomPad,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { usePlayerStore } from '../stores/playerStore'
import { useFavoritesList } from '../hooks/useFavorites'
import { usePlaylists } from '../hooks/usePlaylists'
import { useDownloadStore } from '../stores/downloadStore'
import { historyApi } from '../api/history'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type FilterPill = 'all' | 'playlists' | 'artists' | 'liked' | 'downloads'

type Props = NativeStackScreenProps<any, 'Library'>

/**
 * Library home — segmented pill filter: All / Playlists / Artists / Liked Songs / Downloads
 * Routes to sub-screens for full views.
 */
export function LibraryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const [activeFilter, setActiveFilter] = useState<FilterPill>('all')
  const currentTrack = usePlayerStore((s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null))
  const { data: favorites = [], isLoading: favsLoading } = useFavoritesList()
  const { playlists, isLoading: playlistsLoading } = usePlaylists()
  const { activeDownloads } = useDownloadStore()
  const { data: topArtists = [] } = useQuery({
    queryKey: ['top-artists', 20],
    queryFn: () => historyApi.getTopArtists(20),
    staleTime: 30_000,
  })

  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.lg

  const pills: { key: FilterPill; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'playlists', label: 'Playlists' },
    { key: 'artists', label: 'Artists' },
    { key: 'liked', label: 'Liked Songs' },
    { key: 'downloads', label: 'Downloads' },
  ]

  return (
    <View style={[styles.root, { paddingTop: insets.top + Spacing.base }]}>
      {/* Web-style Header */}
      <View style={styles.header}>
        <View>
          <View style={styles.accentBar} />
          <Text style={styles.pageTitle}>My Music</Text>
        </View>
        <TouchableOpacity
          style={styles.circleBtn}
          hitSlop={8}
          onPress={() => navigation.navigate('PlaylistList')}
        >
          <MaterialIcons name="add" size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Filter pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
        style={styles.pillScroll}
      >
        {pills.map((p) => (
          <TouchableOpacity
            key={p.key}
            style={[styles.pill, activeFilter === p.key && styles.pillActive]}
            onPress={() => setActiveFilter(p.key)}
          >
            <Text
              size="sm"
              weight="medium"
              style={{ color: activeFilter === p.key ? Colors.accentInk : Colors.textSecondary }}
            >
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content based on active filter */}
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPad }}>
        {activeFilter === 'all' && (
          <View style={styles.quickCardsRow}>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => navigation.navigate('MadeForYou')}
            >
              <MaterialIcons name="auto-awesome" size={20} color={Colors.accent} />
              <Text size="sm" weight="bold">Made for You</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => navigation.navigate('History')}
            >
              <MaterialIcons name="history" size={20} color={Colors.accent} />
              <Text size="sm" weight="bold">History</Text>
            </TouchableOpacity>
          </View>
        )}

        {(activeFilter === 'all' || activeFilter === 'playlists') && (
          <Section
            title="Playlists"
            onSeeAll={() => navigation.navigate('PlaylistList')}
            onAdd={() => navigation.navigate('PlaylistList')}
          >
            {playlistsLoading ? (
              <SkeletonRow />
            ) : playlists.length === 0 ? (
              <Text variant="tertiary" size="sm" style={styles.emptyHint}>
                No playlists yet
              </Text>
            ) : (
              playlists.slice(0, activeFilter === 'all' ? 3 : playlists.length).map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  style={styles.listRow}
                  onPress={() => navigation.navigate('PlaylistDetail', { playlistId: pl.id, title: pl.title })}
                >
                  <View style={styles.playlistIcon}>
                    <MaterialIcons name="queue-music" size={24} color={Colors.accent} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text size="md" weight="semibold" numberOfLines={1}>{pl.title}</Text>
                    <Text variant="tertiary" size="xs">
                      By You • {pl.songs?.length ?? 0} {(pl.songs?.length ?? 0) === 1 ? 'song' : 'songs'}
                    </Text>
                  </View>
                  <View style={styles.playIconBtn}>
                    <MaterialIcons name="play-arrow" size={18} color={Colors.textPrimary} />
                  </View>
                </TouchableOpacity>
              ))
            )}
          </Section>
        )}

        {(activeFilter === 'all' || activeFilter === 'artists') && (
          <Section title="Artists" onSeeAll={() => navigation.navigate('TopArtists')}>
            {topArtists.length === 0 ? (
              <Text variant="tertiary" size="sm" style={styles.emptyHint}>
                No top artists yet
              </Text>
            ) : (
              topArtists
                .slice(0, activeFilter === 'all' ? 3 : topArtists.length)
                .map((a: any) => (
                  <TouchableOpacity
                    key={a.artist}
                    style={styles.listRow}
                    onPress={() => navigation.navigate('Search', { initialQuery: a.artist })}
                  >
                    <View style={styles.artistThumb}>
                      {a.thumbnail_url ? (
                        <Image source={{ uri: a.thumbnail_url }} style={styles.artistThumbImg} contentFit="cover" />
                      ) : (
                        <MaterialIcons name="person" size={24} color={Colors.textTertiary} />
                      )}
                    </View>
                    <View style={styles.rowInfo}>
                      <Text size="md" weight="semibold" numberOfLines={1}>{a.artist}</Text>
                      <Text variant="tertiary" size="xs">
                        {a.play_count} {a.play_count === 1 ? 'play' : 'plays'}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
                  </TouchableOpacity>
                ))
            )}
          </Section>
        )}

        {(activeFilter === 'all' || activeFilter === 'liked') && (
          <Section title="Liked Songs" onSeeAll={() => navigation.navigate('Favorites')}>
            {favsLoading ? (
              <SkeletonRow />
            ) : favorites.length === 0 ? (
              <Text variant="tertiary" size="sm" style={styles.emptyHint}>
                No liked songs yet
              </Text>
            ) : (
              favorites
                .slice(0, activeFilter === 'all' ? 5 : favorites.length)
                .map((item) => (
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
                ))
            )}
          </Section>
        )}

        {(activeFilter === 'all' || activeFilter === 'downloads') && (
          <Section title="Downloads" onSeeAll={() => navigation.navigate('Downloads')}>
            {activeDownloads.size === 0 ? (
              <Text variant="tertiary" size="sm" style={styles.emptyHint}>
                No downloaded tracks
              </Text>
            ) : (
              Array.from(activeDownloads.values())
                .slice(0, activeFilter === 'all' ? 3 : undefined)
                .map((dl) => (
                  <View key={dl.id} style={styles.listRow}>
                    <View style={styles.downloadIcon}>
                      <MaterialIcons name="download-done" size={24} color={Colors.success} />
                    </View>
                    <View style={styles.rowInfo}>
                      <Text size="md" weight="semibold" numberOfLines={1}>{dl.title}</Text>
                      <Text variant="tertiary" size="xs">Format • {dl.format?.toUpperCase()}</Text>
                    </View>
                    <View style={styles.playIconBtn}>
                      <MaterialIcons name="play-arrow" size={18} color={Colors.textPrimary} />
                    </View>
                  </View>
                ))
            )}
          </Section>
        )}
      </ScrollView>
    </View>
  )
}

function Section({
  title,
  children,
  onSeeAll,
  onAdd,
}: {
  title: string
  children: React.ReactNode
  onSeeAll?: () => void
  onAdd?: () => void
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text weight="semibold" size="lg">
          {title}
        </Text>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          {onAdd && (
            <TouchableOpacity onPress={onAdd} hitSlop={8}>
              <MaterialIcons name="add" size={20} color={Colors.accent} />
            </TouchableOpacity>
          )}
          {onSeeAll && (
            <TouchableOpacity onPress={onSeeAll}>
              <Text size="xs" style={{ color: Colors.accent }}>
                See all
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
  },
  accentBar: {
    width: 32,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.accent,
    marginBottom: Spacing.sm,
  },
  pageTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.8,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillScroll: { flexGrow: 0 },
  pillRow: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
    gap: Spacing.sm,
  },
  pill: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.sm,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  pillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  section: { marginBottom: Spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xs,
  },
  emptyHint: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  playlistIcon: {
    width: 56,
    height: 56,
    borderRadius: Radii.base,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadIcon: {
    width: 56,
    height: 56,
    borderRadius: Radii.base,
    backgroundColor: 'rgba(74,222,128,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1 },
  playIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCardsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    marginBottom: Spacing.lg,
  },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.base,
    borderRadius: Radii.base,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  artistThumb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: Colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistThumbImg: {
    width: '100%',
    height: '100%',
  },
})

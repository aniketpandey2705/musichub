import React, { useState, useCallback, useRef, useEffect } from 'react'
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Colors,
  Spacing,
  Radii,
  FontSizes,
  GlassElevated,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  getBottomPad,
  FontWeights,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { searchApi } from '../api/search'
import { historyApi } from '../api/history'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import type { SearchResult } from '../types'

const DURATION_OPTS = [null, 'short', 'medium', 'long'] as const
const SORT_OPTS = ['relevance', 'views', 'date'] as const
const LOADING_QUIRKS = [
  'Tuning the guitars...',
  'Waking up the drummer...',
  'Warming up the vocal cords...',
  'Finding the perfect beat...',
  'Spinning the records...',
  'Connecting to the studio...',
]

/** GET /search, GET /history/searches, DELETE /history/searches */
export function SearchScreen({ route }: { route?: any }) {
  const insets = useSafeAreaInsets()
  const initialParam = route?.params?.initialQuery ?? ''
  const [query, setQuery] = useState(initialParam)
  const [submittedQuery, setSubmittedQuery] = useState(initialParam)

  useEffect(() => {
    const incoming = route?.params?.initialQuery
    if (incoming && typeof incoming === 'string') {
      setQuery(incoming)
      setSubmittedQuery(incoming)
    }
  }, [route?.params?.initialQuery])
  const [duration, setDuration] = useState<'short' | 'medium' | 'long' | null>(null)
  const [sort, setSort] = useState<'relevance' | 'views' | 'date'>('relevance')
  const inputRef = useRef<any>(null)
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const currentTrack = usePlayerStore(
    (s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  )

  const { data: searchHistory, refetch: refetchHistory } = useQuery({
    queryKey: ['search-history'],
    queryFn: () => historyApi.getSearches(10),
    enabled: !!user && !submittedQuery,
    staleTime: 30_000,
  })

  const {
    data: results,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ['search', submittedQuery, duration, sort],
    queryFn: () => searchApi.search(submittedQuery, { duration, sort }),
    enabled: !!submittedQuery,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 2,
  })

  const handleSubmit = useCallback(() => {
    const q = query.trim()
    if (!q) return
    setSubmittedQuery(q)
  }, [query])

  const handleClear = () => {
    setQuery('')
    setSubmittedQuery('')
    inputRef.current?.focus()
  }

  const handleClearHistory = async () => {
    await historyApi.clearSearches()
    queryClient.invalidateQueries({ queryKey: ['search-history'] })
  }

  const handleRemoveHistoryItem = async (_item: string) => {
    // No per-item delete endpoint — clear all as closest available action
    await historyApi.clearSearches()
    queryClient.invalidateQueries({ queryKey: ['search-history'] })
  }

  const bottomPad = getBottomPad(insets.bottom, !!currentTrack) + Spacing.base
  const quirkIndex = submittedQuery.length % LOADING_QUIRKS.length
  const loadingQuirk = LOADING_QUIRKS[quirkIndex]

  return (
    <View style={[styles.root, { paddingTop: insets.top + Spacing.base }]}>
      {/* Web-style Header */}
      <View style={styles.headerWrap}>
        <View style={styles.accentBar} />
        <Text style={styles.pageTitle} numberOfLines={1}>
          {isLoading && submittedQuery ? loadingQuirk : 'Search'}
        </Text>
        <Text style={styles.pageSubtitle}>
          Songs, artists, albums, playlists and more
        </Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <MaterialIcons name="search" size={20} color={Colors.textTertiary} />
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Search for songs…"
            placeholderTextColor={Colors.textTertiary}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSubmit}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={handleClear} hitSlop={8}>
              <MaterialIcons name="close" size={18} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
          {(isLoading || isFetching) && (
            <View style={styles.loadingDot} />
          )}
        </View>
      </View>

      {/* Filter pills — only when results are showing */}
      {submittedQuery ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          {DURATION_OPTS.map((d) => (
            <TouchableOpacity
              key={String(d)}
              style={[styles.pill, duration === d && styles.pillActive]}
              onPress={() => setDuration(d)}
            >
              <Text
                size="xs"
                weight="medium"
                style={{ color: duration === d ? Colors.accentInk : Colors.textSecondary }}
              >
                {d === null ? 'Any length' : d.charAt(0).toUpperCase() + d.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
          {SORT_OPTS.map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.pill, sort === s && styles.pillActive]}
              onPress={() => setSort(s)}
            >
              <Text
                size="xs"
                weight="medium"
                style={{ color: sort === s ? Colors.accentInk : Colors.textSecondary }}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      {/* Content area */}
      {!submittedQuery ? (
        /* Pre-search: recent searches */
        <ScrollView contentContainerStyle={[styles.historyContent, { paddingBottom: bottomPad }]}>
          {searchHistory && searchHistory.length > 0 ? (
            <>
              <View style={styles.historyHeader}>
                <Text size="xs" weight="semibold" variant="tertiary" style={styles.historyLabel}>
                  RECENT SEARCHES
                </Text>
                <TouchableOpacity onPress={handleClearHistory}>
                  <Text size="xs" style={{ color: Colors.accent }}>
                    Clear all
                  </Text>
                </TouchableOpacity>
              </View>
              {searchHistory.map((q) => (
                <View key={q} style={styles.historyItem}>
                  <TouchableOpacity
                    style={styles.historyItemContent}
                    onPress={() => { setQuery(q); setSubmittedQuery(q) }}
                  >
                    <MaterialIcons name="history" size={16} color={Colors.textTertiary} />
                    <Text size="sm">{q}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleRemoveHistoryItem(q)}
                    hitSlop={8}
                    style={styles.removeBtn}
                  >
                    <MaterialIcons name="close" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          ) : (
            <EmptyState
              icon="search"
              title="Search for music"
              subtitle="Find songs from YouTube by title or artist"
            />
          )}
        </ScrollView>
      ) : error ? (
        <EmptyState
          icon="error-outline"
          title="Search failed"
          subtitle={(error as Error).message}
        />
      ) : isLoading ? (
        <ScrollView contentContainerStyle={{ paddingBottom: bottomPad }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </ScrollView>
      ) : results && results.results.length === 0 ? (
        <EmptyState
          icon="search-off"
          title={`No results for "${submittedQuery}"`}
          subtitle="Try different keywords or filters"
        />
      ) : (
        <View style={{ flex: 1 }}>
          <FlatList
            data={results?.results ?? []}
            keyExtractor={(item) => item.video_id}
            renderItem={({ item }) => (
              <SongRow
                song={item}
                isCurrent={currentTrack?.video_id === item.video_id}
              />
            )}
            contentContainerStyle={{ paddingBottom: bottomPad }}
          />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  headerWrap: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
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
  pageSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.textTertiary,
    marginTop: 2,
  },
  searchRow: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    ...GlassElevated,
    borderRadius: Radii.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    minHeight: 46,
  },
  input: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    padding: 0,
  },
  loadingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent,
  },
  filterScroll: {
    // ANDROID FIX: explicit height prevents the horizontal ScrollView from expanding
    // to fill remaining flex space (a known Android React Native behavior where
    // horizontal scroll views without a bounded height stretch to fill the parent).
    height: 44,
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: Spacing.xs,
  },
  filterRow: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    alignItems: 'center',   // prevents pills from stretching to scroll view height
    height: 44,
  },
  pill: {
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.sm,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignSelf: 'center',
  },
  pillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  historyContent: { paddingTop: Spacing.sm, paddingHorizontal: Spacing.base },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  historyLabel: { letterSpacing: 0.8 },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
  },
  historyItemContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  removeBtn: { padding: 4 },
})

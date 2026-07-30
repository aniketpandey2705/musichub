import React, { useState, useCallback, useRef } from 'react'
import {
  View,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Colors, Spacing, Radii, FontSizes, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths, Shadows } from '../constants/theme'
import { Text } from '../components/Text'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { searchApi } from '../api/search'
import { historyApi } from '../api/history'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import type { SearchResult } from '../types'

const DURATION_OPTS = [null, 'short', 'medium', 'long'] as const
const SORT_OPTS = ['relevance', 'views', 'date'] as const

export function SearchScreen() {
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [duration, setDuration] = useState<'short' | 'medium' | 'long' | null>(null)
  const [sort, setSort] = useState<'relevance' | 'views' | 'date'>('relevance')
  const inputRef = useRef<TextInput>(null)
  const user = useAuthStore((s) => s.user)
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const pushToast = useToastStore((s) => s.pushToast)

  const { data: searchHistory } = useQuery({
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
    staleTime: 1000 * 60 * 60, // 1 hour
    gcTime: 1000 * 60 * 60 * 2, // 2 hours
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

  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Search bar */}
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
          <TouchableOpacity onPress={handleClear}>
            <MaterialIcons name="close" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        {(isLoading || isFetching) && (
          <ActivityIndicator size="small" color={Colors.accent} />
        )}
      </View>

      {/* Filters */}
      {submittedQuery ? (
        <View style={styles.filters}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {DURATION_OPTS.map((d) => (
              <TouchableOpacity
                key={String(d)}
                style={[styles.chip, duration === d && styles.chipActive]}
                onPress={() => setDuration(d)}
              >
                <Text size="xs" style={{ color: duration === d ? Colors.accentInk : Colors.textSecondary }}>
                  {d === null ? 'Any length' : d.charAt(0).toUpperCase() + d.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
            {SORT_OPTS.map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.chip, sort === s && styles.chipActive]}
                onPress={() => setSort(s)}
              >
                <Text size="xs" style={{ color: sort === s ? Colors.accentInk : Colors.textSecondary }}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Results / empty states */}
      {!submittedQuery ? (
        <ScrollView
          contentContainerStyle={[styles.suggestionContent, { paddingBottom: bottomPad }]}
        >
          {searchHistory && searchHistory.length > 0 && (
            <View style={styles.historySection}>
              <Text variant="tertiary" size="xs" weight="semibold" style={styles.historyLabel}>
                RECENT SEARCHES
              </Text>
              {searchHistory.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.historyItem}
                  onPress={() => { setQuery(q); setSubmittedQuery(q) }}
                >
                  <MaterialIcons name="history" size={16} color={Colors.textTertiary} />
                  <Text size="sm">{q}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {(!searchHistory || searchHistory.length === 0) && (
            <EmptyState icon="search" title="Search for music" subtitle="Find songs from YouTube by title or artist" />
          )}
        </ScrollView>
      ) : error ? (
        <EmptyState icon="error-outline" title="Search failed" subtitle={(error as Error).message} />
      ) : isLoading ? (
        <ScrollView contentContainerStyle={{ paddingBottom: bottomPad }}>
          {Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)}
        </ScrollView>
      ) : results && results.results.length === 0 ? (
        <EmptyState icon="search-off" title={`No results for "${submittedQuery}"`} subtitle="Try different keywords or filters" />
      ) : (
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
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.base,
    backgroundColor: Colors.white,
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    minHeight: 44,
  },
  input: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    padding: 0,
  },
  filters: {
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
    marginBottom: Spacing.xs,
  },
  filterRow: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.xl,
    backgroundColor: Colors.white,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  suggestionContent: {
    paddingTop: Spacing.base,
  },
  historySection: { paddingHorizontal: Spacing.base },
  historyLabel: {
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
  },
})

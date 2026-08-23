import React, { useState } from 'react'
import { View, FlatList, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Colors, Spacing, MINI_PLAYER_HEIGHT, MINI_PLAYER_MARGIN, TAB_BAR_HEIGHT, getBottomPad } from '../constants/theme'
import { SongRow } from '../components/SongRow'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { Text } from '../components/Text'
import { historyApi } from '../api/history'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { timeAgo } from '../utils/format'

type Tab = 'plays' | 'downloads'

export function HistoryScreen() {
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<Tab>('plays')
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack)

  const { data: plays = [], isLoading: playsLoading } = useQuery({
    queryKey: ['history-plays'],
    queryFn: () => historyApi.getPlays(50),
    enabled: !!user && tab === 'plays',
    staleTime: 30_000,
  })

  const { data: downloads = [], isLoading: dloading } = useQuery({
    queryKey: ['history-downloads'],
    queryFn: () => historyApi.getDownloads(50),
    enabled: !!user && tab === 'downloads',
    staleTime: 30_000,
  })

  const clearPlaysMutation = useMutation({
    mutationFn: historyApi.clearPlays,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['history-plays'] }),
  })

  const clearDownloadsMutation = useMutation({
    mutationFn: historyApi.clearDownloads,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['history-downloads'] }),
  })

  const handleClear = () => {
    Alert.alert(
      'Clear history',
      `Clear your ${tab === 'plays' ? 'play' : 'download'} history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => tab === 'plays'
            ? clearPlaysMutation.mutate()
            : clearDownloadsMutation.mutate(),
        },
      ]
    )
  }

  const isLoading = tab === 'plays' ? playsLoading : dloading
  const items = tab === 'plays' ? plays : downloads

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Tab switcher */}
      <View style={styles.tabs}>
        {(['plays', 'downloads'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text
              size="sm"
              weight={tab === t ? 'semibold' : 'regular'}
              style={{ color: tab === t ? Colors.accent : Colors.textSecondary }}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        {items.length > 0 && (
          <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
            <MaterialIcons name="delete-outline" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <FlatList
          data={Array.from({ length: 6 })}
          keyExtractor={(_, i) => String(i)}
          renderItem={() => <SkeletonRow />}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="history"
          title={`No ${tab} history`}
          subtitle={tab === 'plays' ? 'Play a song to see it here' : 'Download songs to see them here'}
        />
      ) : tab === 'plays' ? (
        <FlatList
          data={plays}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SongRow
              song={{
                video_id: item.video_id,
                title: item.title,
                channel: item.channel,
                thumbnail_url: item.thumbnail_url,
                duration: item.duration,
                subtitle: timeAgo(item.played_at),
              }}
              isCurrent={currentTrack?.video_id === item.video_id}
            />
          )}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      ) : (
        <FlatList
          data={downloads}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SongRow
              song={{
                video_id: item.video_id,
                title: item.title,
                channel: item.channel,
                thumbnail_url: item.thumbnail_url,
                duration: item.duration,
                subtitle: `${item.format.toUpperCase()} · ${item.status} · ${timeAgo(item.created_at)}`,
              }}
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
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: Spacing.base,
    alignItems: 'center',
  },
  tab: {
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,   // was Spacing.sm (8px); base (16px) = comfortable touch target
    borderBottomWidth: 2,
    borderColor: 'transparent',
    marginRight: Spacing.sm,
  },
  tabActive: { borderColor: Colors.accent },
  clearBtn: { padding: Spacing.xs },
})

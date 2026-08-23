import React from 'react'
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import {
  Colors,
  Spacing,
  Radii,
  GlassStyle,
  GlassElevated,
  FontWeights,
} from '../constants/theme'
import { Text } from '../components/Text'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToastStore } from '../stores/toastStore'
import { useDownloadStore } from '../stores/downloadStore'
import { historyApi } from '../api/history'
import { formatFileSize } from '../utils/format'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'StorageData'>

/**
 * Storage & Data settings screen.
 * Actions:
 * - Clear search history → DELETE /history/searches
 * - Clear play history → DELETE /history/plays
 * - Clear download history → DELETE /history/downloads
 */
export function StorageDataScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { activeDownloads } = useDownloadStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const queryClient = useQueryClient()
  const [confirm, setConfirm] = React.useState<null | 'searches' | 'plays' | 'dl_history'>(null)

  // Compute total download size from completed downloads
  const totalDownloadSize = Array.from(activeDownloads.values())
    .filter((d) => d.status === 'done')
    .reduce((acc, d) => acc + (d.file_size ?? 0), 0)

  const handleClear = async () => {
    if (!confirm) return
    try {
      if (confirm === 'searches') {
        await historyApi.clearSearches()
        queryClient.invalidateQueries({ queryKey: ['search-history'] })
        pushToast('success', 'Search history cleared')
      } else if (confirm === 'plays') {
        await historyApi.clearPlays()
        queryClient.invalidateQueries({ queryKey: ['home-plays'] })
        pushToast('success', 'Play history cleared')
      } else if (confirm === 'dl_history') {
        await historyApi.clearDownloads()
        queryClient.invalidateQueries({ queryKey: ['downloads'] })
        pushToast('success', 'Download history cleared')
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to clear'
      pushToast('error', msg)
    }
    setConfirm(null)
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.base },
      ]}
    >
      {/* Downloads summary */}
      <Section title="Downloads">
        <View style={styles.statRow}>
          <MaterialIcons name="download-done" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Cached downloads
          </Text>
          <Text size="sm" variant="secondary" tabular>
            {activeDownloads.size} files
          </Text>
        </View>
        <View style={styles.statRow}>
          <MaterialIcons name="storage" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Total size
          </Text>
          <Text size="sm" variant="secondary" tabular>
            {totalDownloadSize > 0 ? formatFileSize(totalDownloadSize) : '—'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.dangerRow}
          onPress={() => setConfirm('dl_history')}
        >
          <MaterialIcons name="delete-sweep" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger, flex: 1 }} size="sm">
            Clear download history
          </Text>
        </TouchableOpacity>
      </Section>

      {/* History */}
      <Section title="History">
        <TouchableOpacity
          style={styles.dangerRow}
          onPress={() => setConfirm('searches')}
        >
          <MaterialIcons name="search-off" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger, flex: 1 }} size="sm">
            Clear search history
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dangerRow}
          onPress={() => setConfirm('plays')}
        >
          <MaterialIcons name="history-toggle-off" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger, flex: 1 }} size="sm">
            Clear play history
          </Text>
        </TouchableOpacity>
      </Section>

      {/* Info */}
      <Text variant="tertiary" size="xs" style={styles.footer}>
        MusicHub caches stream URLs and thumbnails on device. Clearing history
        does not delete downloaded audio files.
      </Text>

      {/* Confirmation */}
      <ConfirmDialog
        visible={!!confirm}
        title={
          confirm === 'searches'
            ? 'Clear search history'
            : confirm === 'plays'
            ? 'Clear play history'
            : 'Clear download history'
        }
        message="This action cannot be undone."
        confirmLabel="Clear"
        destructive
        onConfirm={handleClear}
        onCancel={() => setConfirm(null)}
      />
    </ScrollView>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text size="xs" weight="semibold" variant="tertiary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </Text>
      <View style={sectionBody}>{children}</View>
    </View>
  )
}

const sectionBody = {
  ...GlassStyle,
  borderRadius: Radii.lg,
  paddingHorizontal: Spacing.base,
  overflow: 'hidden' as const,
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['3xl'], gap: Spacing.xl },
  section: { gap: Spacing.xs },
  sectionTitle: { letterSpacing: 0.8, marginBottom: Spacing.xs },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
  },
  footer: {
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
})

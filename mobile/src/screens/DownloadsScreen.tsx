import React from 'react'
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { File, Paths } from 'expo-file-system'
import {
  Colors,
  Spacing,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  Radii,
  getBottomPad,
} from '../constants/theme'
import { Text } from '../components/Text'
import { Thumbnail } from '../components/Thumbnail'
import { EmptyState } from '../components/EmptyState'
import { useDownloadStore } from '../stores/downloadStore'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { downloadApi } from '../api/download'
import { formatDuration, formatFileSize } from '../utils/format'
import type { Download } from '../types'
import { getToken } from '../utils/secureStore'

/** GET /history/downloads, DELETE /download/{id}, GET /download/{id}/status */
export function DownloadsScreen() {
  const insets = useSafeAreaInsets()
  const { activeDownloads, cancelDownload, removeDownload } = useDownloadStore()
  const currentTrack = usePlayerStore(
    (s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  )
  const pushToast = useToastStore((s) => s.pushToast)
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack)

  const downloads = Array.from(activeDownloads.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  // Total size of completed downloads
  const totalSize = downloads
    .filter((d) => d.status === 'done' && d.file_size)
    .reduce((acc, d) => acc + (d.file_size ?? 0), 0)

  const handleSaveToDevice = async (dl: Download) => {
    if (dl.status !== 'done') return
    try {
      const token = await getToken()
      const fileUrl = downloadApi.getFileUrl(dl.id)
      const ext = dl.format === 'mp3' ? 'mp3' : 'm4a'
      const destFile = new File(Paths.document, `${dl.id}.${ext}`)

      pushToast('info', 'Saving to app storage…')
      await File.downloadFileAsync(fileUrl, destFile, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        idempotent: true,
      })
      pushToast('success', 'Saved to app storage')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Save failed'
      pushToast('error', msg)
    }
  }

  if (downloads.length === 0) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <EmptyState
          icon="download"
          title="No downloads"
          subtitle='Tap "..." on any song and choose Download'
        />
      </View>
    )
  }

  return (
    <FlatList
      style={[styles.root, { paddingTop: insets.top }]}
      data={downloads}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={
        totalSize > 0 ? (
          <View style={styles.storageHeader}>
            <MaterialIcons name="storage" size={16} color={Colors.textTertiary} />
            <Text variant="tertiary" size="xs">
              {formatFileSize(totalSize)} used
            </Text>
          </View>
        ) : undefined
      }
      renderItem={({ item }) => (
        <DownloadRow
          download={item}
          onCancel={() =>
            cancelDownload(item.id).catch((e: unknown) => {
              const msg = e instanceof Error ? e.message : 'Cancel failed'
              pushToast('error', msg)
            })
          }
          onRemove={() => removeDownload(item.id)}
          onSave={() => handleSaveToDevice(item)}
        />
      )}
      contentContainerStyle={{ paddingBottom: bottomPad }}
    />
  )
}

// ─── Download row ─────────────────────────────────────────────────────────────

function DownloadRow({
  download: dl,
  onCancel,
  onRemove,
  onSave,
}: {
  download: Download
  onCancel: () => void
  onRemove: () => void
  onSave: () => void
}) {
  const isActive =
    dl.status === 'downloading' || dl.status === 'converting' || dl.status === 'pending'
  const isDone = dl.status === 'done'
  const isError = dl.status === 'error'
  const isCancelled = dl.status === 'cancelled'

  const statusColor = isDone
    ? Colors.success
    : isError
    ? Colors.danger
    : isCancelled
    ? Colors.textTertiary
    : Colors.accent

  const statusLabel =
    {
      pending: 'Waiting…',
      downloading: `${dl.progress.toFixed(0)}%${dl.speed ? ` · ${dl.speed}` : ''}`,
      converting: 'Converting…',
      done: 'Downloaded',
      error: dl.error_message ?? 'Error',
      cancelled: 'Cancelled',
    }[dl.status] ?? dl.status

  return (
    <View style={styles.row}>
      <Thumbnail uri={dl.thumbnail_url} size={48} />
      <View style={styles.info}>
        <Text size="sm" weight="medium" numberOfLines={1}>
          {dl.title}
        </Text>
        <Text variant="tertiary" size="xs" numberOfLines={1}>
          {dl.channel} · {dl.format.toUpperCase()} · {formatDuration(dl.duration)}
          {dl.file_size ? ` · ${formatFileSize(dl.file_size)}` : ''}
        </Text>

        {/* Progress bar for active downloads */}
        {isActive && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(dl.progress, 100)}%` }]} />
          </View>
        )}

        <Text size="xs" style={{ color: statusColor, marginTop: 2 }}>
          {statusLabel}
        </Text>
      </View>

      <View style={styles.actions}>
        {isActive && (
          <>
            <ActivityIndicator size="small" color={Colors.accent} />
            <TouchableOpacity onPress={onCancel} hitSlop={8}>
              <MaterialIcons name="close" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          </>
        )}
        {isDone && (
          <TouchableOpacity onPress={onSave} hitSlop={8}>
            <MaterialIcons name="save-alt" size={20} color={Colors.accent} />
          </TouchableOpacity>
        )}
        {(isDone || isError || isCancelled) && (
          <TouchableOpacity onPress={onRemove} hitSlop={8}>
            <MaterialIcons name="delete-outline" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  storageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
  },
  info: { flex: 1, minWidth: 0 },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: Radii.pill,
    marginTop: Spacing.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRadius: Radii.pill,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
})

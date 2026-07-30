import React from 'react'
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { File, Paths } from 'expo-file-system'
import { Colors, Spacing, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, Radii, BorderWidths } from '../constants/theme'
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

export function DownloadsScreen() {
  const insets = useSafeAreaInsets()
  const { activeDownloads, cancelDownload, removeDownload } = useDownloadStore()
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const pushToast = useToastStore((s) => s.pushToast)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  const downloads = Array.from(activeDownloads.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const handleSaveToDevice = async (dl: Download) => {
    if (dl.status !== 'done') return
    try {
      const token = await getToken()
      const fileUrl = downloadApi.getFileUrl(dl.id)
      const ext = dl.format === 'mp3' ? 'mp3' : 'm4a'
      // Use the v19 File.downloadFileAsync static method (SDK 54)
      const destFile = new File(Paths.document, `${dl.id}.${ext}`)

      pushToast('info', 'Saving to app storage…')
      await File.downloadFileAsync(
        fileUrl,
        destFile,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          idempotent: true,
        }
      )

      pushToast('success', 'Saved to app storage')
      Alert.alert(
        'File saved',
        `"${dl.title}" has been saved to the app's local storage.\n\n` +
        'Note: On mobile, files are stored in the app\'s sandboxed storage. ' +
        'To access it in a file manager, you may need to share the file from within the app.',
        [{ text: 'OK' }]
      )
    } catch (e: any) {
      pushToast('error', e.message ?? 'Save failed')
    }
  }

  if (downloads.length === 0) {
    return (
      <EmptyState
        icon="download"
        title="No downloads"
        subtitle="Tap the download icon on any song to start"
      />
    )
  }

  return (
    <FlatList
      style={[styles.root, { paddingTop: insets.top }]}
      data={downloads}
      keyExtractor={(d) => d.id}
      renderItem={({ item }) => (
        <DownloadRow
          download={item}
          onCancel={() => cancelDownload(item.id).catch((e) => pushToast('error', e.message))}
          onRemove={() => removeDownload(item.id)}
          onSave={() => handleSaveToDevice(item)}
        />
      )}
      contentContainerStyle={{ paddingBottom: bottomPad }}
    />
  )
}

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
  const isActive = dl.status === 'downloading' || dl.status === 'converting' || dl.status === 'pending'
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

  const statusLabel = {
    pending: 'Waiting…',
    downloading: `${dl.progress.toFixed(0)}%${dl.speed ? ` · ${dl.speed}` : ''}`,
    converting: 'Converting…',
    done: 'Done',
    error: dl.error_message ?? 'Error',
    cancelled: 'Cancelled',
  }[dl.status]

  return (
    <View style={styles.row}>
      <Thumbnail uri={dl.thumbnail_url} size={48} />
      <View style={styles.info}>
        <Text size="sm" weight="medium" numberOfLines={1}>{dl.title}</Text>
        <Text variant="tertiary" size="xs" numberOfLines={1}>
          {dl.channel} · {dl.format.toUpperCase()} · {formatDuration(dl.duration)}
          {dl.file_size ? ` · ${formatFileSize(dl.file_size)}` : ''}
        </Text>
        {isActive && (
          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, { width: `${dl.progress}%` }]}
            />
          </View>
        )}
        <Text size="xs" style={{ color: statusColor, marginTop: 2 }}>{statusLabel}</Text>
      </View>
      <View style={styles.actions}>
        {isActive && (
          <TouchableOpacity onPress={onCancel} hitSlop={8}>
            <MaterialIcons name="close" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        {isDone && (
          <TouchableOpacity onPress={onSave} hitSlop={8} style={styles.saveBtn}>
            <MaterialIcons name="save-alt" size={20} color={Colors.accent} />
          </TouchableOpacity>
        )}
        {(isDone || isError || isCancelled) && (
          <TouchableOpacity onPress={onRemove} hitSlop={8}>
            <MaterialIcons name="delete-outline" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        {isActive && (
          <ActivityIndicator size="small" color={Colors.accent} style={{ marginLeft: 4 }} />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  info: { flex: 1, minWidth: 0 },
  progressBar: {
    height: 12,
    backgroundColor: Colors.white,
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    marginTop: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRightWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  saveBtn: { padding: 2 },
})

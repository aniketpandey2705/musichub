import React, { useState } from 'react'
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import {
  Colors,
  Spacing,
  Radii,
  FontSizes,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  GlassElevated,
  Shadows,
  getBottomPad,
} from '../constants/theme'
import { Text } from '../components/Text'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Button } from '../components/Button'
import { usePlaylists } from '../hooks/usePlaylists'
import { useToastStore } from '../stores/toastStore'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { Playlist } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistList'>

/** GET /playlists, POST /playlists, DELETE /playlists/{id} */
export function PlaylistListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { playlists, isLoading, createPlaylist, deletePlaylist, renamePlaylist } = usePlaylists()
  const pushToast = useToastStore((s) => s.pushToast)
  const currentTrack = usePlayerStore(
    (s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  )
  const bottomPad = getBottomPad(insets.bottom, !!currentTrack)

  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [renaming, setRenaming] = useState<Playlist | null>(null)
  const [renameTitle, setRenameTitle] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Playlist | null>(null)

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    try {
      await createPlaylist(newTitle.trim())
      pushToast('success', 'Playlist created')
      setCreating(false)
      setNewTitle('')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to create playlist'
      pushToast('error', msg)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deletePlaylist(deleteTarget.id)
      pushToast('success', 'Playlist deleted')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to delete playlist'
      pushToast('error', msg)
    }
    setDeleteTarget(null)
  }

  const handleRename = async () => {
    if (!renaming || !renameTitle.trim()) return
    try {
      await renamePlaylist({ id: renaming.id, title: renameTitle.trim() })
      pushToast('success', 'Playlist renamed')
      setRenaming(null)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to rename playlist'
      pushToast('error', msg)
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text size="xl" weight="bold">
          Playlists
        </Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setCreating(true)}>
          <MaterialIcons name="add" size={24} color={Colors.accentInk} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <FlatList
          data={Array.from({ length: 4 })}
          keyExtractor={(_, i) => String(i)}
          renderItem={() => <SkeletonRow />}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      ) : playlists.length === 0 ? (
        <EmptyState
          icon="playlist-add"
          title="No playlists yet"
          subtitle="Tap + to create your first playlist"
          action={
            <Button label="Create playlist" variant="glass" onPress={() => setCreating(true)} />
          }
        />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() =>
                navigation.navigate('PlaylistDetail', { playlistId: item.id, title: item.title })
              }
              activeOpacity={0.75}
            >
              <View style={styles.playlistIcon}>
                <MaterialIcons name="queue-music" size={24} color={Colors.accent} />
              </View>
              <View style={styles.rowInfo}>
                <Text weight="semibold" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text variant="tertiary" size="xs">
                  {item.song_count ?? 0} {item.song_count !== 1 ? 'songs' : 'song'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setRenaming(item)
                  setRenameTitle(item.title)
                }}
                hitSlop={8}
                style={styles.menuBtn}
              >
                <MaterialIcons name="drive-file-rename-outline" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDeleteTarget(item)}
                hitSlop={8}
                style={styles.menuBtn}
              >
                <MaterialIcons name="delete-outline" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      )}

      {/* Create playlist bottom sheet */}
      <GlassInputModal
        visible={creating}
        title="New playlist"
        placeholder="Playlist name"
        value={newTitle}
        onChange={setNewTitle}
        onConfirm={handleCreate}
        onCancel={() => { setCreating(false); setNewTitle('') }}
        confirmLabel="Create"
      />

      {/* Rename playlist modal */}
      <GlassInputModal
        visible={!!renaming}
        title="Rename playlist"
        placeholder="Playlist name"
        value={renameTitle}
        onChange={setRenameTitle}
        onConfirm={handleRename}
        onCancel={() => setRenaming(null)}
        confirmLabel="Rename"
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        visible={!!deleteTarget}
        title="Delete playlist"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  )
}

// ─── Glass input modal (create/rename) ───────────────────────────────────────

function GlassInputModal({
  visible,
  title,
  placeholder,
  value,
  onChange,
  onConfirm,
  onCancel,
  confirmLabel,
}: {
  visible: boolean
  title: string
  placeholder: string
  value: string
  onChange: (v: string) => void
  onConfirm: () => void
  onCancel: () => void
  confirmLabel: string
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <TouchableWithoutFeedback onPress={onCancel}>
        <View style={modalStyles.overlay} />
      </TouchableWithoutFeedback>
      <View style={modalStyles.centeredBox} pointerEvents="box-none">
        <View style={modalStyles.card}>
          <View style={modalStyles.handle} />
          <Text weight="semibold" size="md" style={{ marginBottom: Spacing.base }}>
            {title}
          </Text>
          <TextInput
            style={modalStyles.input}
            placeholder={placeholder}
            placeholderTextColor={Colors.textTertiary}
            value={value}
            onChangeText={onChange}
            autoFocus
            selectionColor={Colors.accent}
          />
          <View style={modalStyles.buttons}>
            <Button label="Cancel" variant="glass" onPress={onCancel} style={{ flex: 1 }} />
            <Button label={confirmLabel} variant="primary" onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
  },
  playlistIcon: {
    width: 56,    // matches SongRow thumbnail size
    height: 56,
    borderRadius: Radii.base,   // was Radii.base already — unchanged
    backgroundColor: 'rgba(198,241,53,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1 },
  menuBtn: { padding: 4 },
})

const modalStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.bgOverlay,
  },
  centeredBox: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    backgroundColor: Colors.bgSheet,   // ← was rgba(22,22,34,0.97); now uses theme token
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.float,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  input: {
    ...GlassElevated,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 4,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    minHeight: 48,
    marginBottom: Spacing.xs,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
})

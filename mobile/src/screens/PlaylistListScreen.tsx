import React, { useState } from 'react'
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  TouchableWithoutFeedback,
  Alert,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, FontSizes, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths, Shadows } from '../constants/theme'
import { Text } from '../components/Text'
import { SkeletonRow } from '../components/SkeletonRow'
import { EmptyState } from '../components/EmptyState'
import { usePlaylists } from '../hooks/usePlaylists'
import { useToastStore } from '../stores/toastStore'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { Playlist } from '../types'

type Props = NativeStackScreenProps<any, 'PlaylistList'>

export function PlaylistListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { playlists, isLoading, createPlaylist, deletePlaylist, renamePlaylist } = usePlaylists()
  const pushToast = useToastStore((s) => s.pushToast)
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [renaming, setRenaming] = useState<Playlist | null>(null)
  const [renameTitle, setRenameTitle] = useState('')

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    try {
      await createPlaylist(newTitle.trim())
      pushToast('success', 'Playlist created')
      setCreating(false)
      setNewTitle('')
    } catch (e: any) {
      pushToast('error', e.message)
    }
  }

  const handleDelete = (pl: Playlist) => {
    Alert.alert('Delete playlist', `Delete "${pl.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePlaylist(pl.id)
            pushToast('success', 'Playlist deleted')
          } catch (e: any) {
            pushToast('error', e.message)
          }
        },
      },
    ])
  }

  const handleRename = async () => {
    if (!renaming || !renameTitle.trim()) return
    try {
      await renamePlaylist({ id: renaming.id, title: renameTitle.trim() })
      pushToast('success', 'Playlist renamed')
      setRenaming(null)
    } catch (e: any) {
      pushToast('error', e.message)
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text size="xl" weight="bold">Playlists</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setCreating(true)}
        >
          <MaterialIcons name="add" size={22} color={Colors.accent} />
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
        />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation.navigate('PlaylistDetail', { playlistId: item.id, title: item.title })}
              onLongPress={() => {
                setRenaming(item)
                setRenameTitle(item.title)
              }}
              activeOpacity={0.75}
            >
              <View style={styles.playlistIcon}>
                <MaterialIcons name="queue-music" size={24} color={Colors.accent} />
              </View>
              <View style={styles.rowInfo}>
                <Text weight="semibold" numberOfLines={1}>{item.title}</Text>
                <Text variant="tertiary" size="xs">
                  {item.song_count ?? 0} song{item.song_count !== 1 ? 's' : ''}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleDelete(item)}
                hitSlop={8}
              >
                <MaterialIcons name="delete-outline" size={20} color={Colors.textTertiary} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingBottom: bottomPad }}
        />
      )}

      {/* Create modal */}
      <InputModal
        visible={creating}
        title="New playlist"
        placeholder="Playlist name"
        value={newTitle}
        onChange={setNewTitle}
        onConfirm={handleCreate}
        onCancel={() => { setCreating(false); setNewTitle('') }}
        confirmLabel="Create"
      />

      {/* Rename modal */}
      <InputModal
        visible={!!renaming}
        title="Rename playlist"
        placeholder="Playlist name"
        value={renameTitle}
        onChange={setRenameTitle}
        onConfirm={handleRename}
        onCancel={() => setRenaming(null)}
        confirmLabel="Rename"
      />
    </View>
  )
}

function InputModal({
  visible, title, placeholder, value, onChange, onConfirm, onCancel, confirmLabel,
}: {
  visible: boolean; title: string; placeholder: string; value: string
  onChange: (v: string) => void; onConfirm: () => void; onCancel: () => void; confirmLabel: string
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <TouchableWithoutFeedback onPress={onCancel}>
        <View style={modalStyles.overlay} />
      </TouchableWithoutFeedback>
      <View style={modalStyles.card}>
        <Text weight="semibold" size="md" style={{ marginBottom: Spacing.base }}>{title}</Text>
        <TextInput
          style={modalStyles.input}
          placeholder={placeholder}
          placeholderTextColor={Colors.textTertiary}
          value={value}
          onChangeText={onChange}
          autoFocus
        />
        <View style={modalStyles.buttons}>
          <TouchableOpacity style={modalStyles.btnGhost} onPress={onCancel}>
            <Text variant="secondary">Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={modalStyles.btnAccent} onPress={onConfirm}>
            <Text style={{ color: Colors.accentInk }} weight="semibold">{confirmLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  addBtn: { padding: Spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  playlistIcon: {
    width: 48,
    height: 48,
    borderRadius: Radii.base,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1 },
})

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  card: {
    position: 'absolute',
    left: Spacing.xl,
    right: Spacing.xl,
    top: '35%',
    backgroundColor: Colors.white,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.lg,
  },
  input: {
    backgroundColor: Colors.bgSurface,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    borderRadius: Radii.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    marginBottom: Spacing.base,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  btnGhost: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    backgroundColor: Colors.bgSurface,
  },
  btnAccent: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
    backgroundColor: Colors.accent,
  },
})

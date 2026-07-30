import React from 'react'
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths } from '../constants/theme'
import { Text } from '../components/Text'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'Library'>

const SECTIONS = [
  { icon: 'favorite' as const,   label: 'Favorites',  route: 'Favorites',  subtitle: 'Your liked songs' },
  { icon: 'history' as const,    label: 'History',    route: 'History',    subtitle: 'Recently played' },
  { icon: 'playlist-play' as const, label: 'Playlists', route: 'PlaylistList', subtitle: 'Your collections' },
]

export function LibraryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.base, paddingBottom: bottomPad }]}
    >
      <Text size="xl" weight="bold" style={styles.title}>Library</Text>
      {SECTIONS.map((s) => (
        <TouchableOpacity
          key={s.route}
          style={styles.row}
          onPress={() => navigation.navigate(s.route)}
          activeOpacity={0.75}
        >
          <View style={styles.iconContainer}>
            <MaterialIcons name={s.icon} size={24} color={Colors.accent} />
          </View>
          <View style={styles.rowInfo}>
            <Text weight="semibold">{s.label}</Text>
            <Text variant="tertiary" size="xs">{s.subtitle}</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { paddingHorizontal: Spacing.base },
  title: { marginBottom: Spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: Radii.base,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1 },
})

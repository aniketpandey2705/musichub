import React, { useState, useEffect } from 'react'
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Switch,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Colors, Spacing, Radii, FontSizes, MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT, BorderWidths, Shadows } from '../constants/theme'
import { Text } from '../components/Text'
import { Button } from '../components/Button'
import { useAuthStore } from '../stores/authStore'
import { useToastStore } from '../stores/toastStore'
import { usePlayerStore } from '../stores/playerStore'

const API_URL_KEY = 'musichub_api_base_url'
const DEFAULT_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'

export function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const { user, logout } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const { queue, clearQueue } = usePlayerStore()
  const currentTrack = usePlayerStore((s) => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  const bottomPad = TAB_BAR_HEIGHT + (currentTrack ? MINI_PLAYER_HEIGHT : 0) + insets.bottom

  const [apiUrl, setApiUrl] = useState(DEFAULT_URL)
  const [editingUrl, setEditingUrl] = useState(false)
  const [draftUrl, setDraftUrl] = useState(DEFAULT_URL)

  useEffect(() => {
    AsyncStorage.getItem(API_URL_KEY).then((v) => {
      if (v) setApiUrl(v)
    })
  }, [])

  const handleSaveUrl = async () => {
    const trimmed = draftUrl.trim().replace(/\/$/, '') // strip trailing slash
    await AsyncStorage.setItem(API_URL_KEY, trimmed)
    setApiUrl(trimmed)
    setEditingUrl(false)
    pushToast('success', 'API URL saved — restart the app for changes to take effect')
  }

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ])
  }

  const handleClearQueue = () => {
    if (queue.length === 0) return
    Alert.alert('Clear queue', 'Clear the current playback queue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearQueue },
    ])
  }

  const handleClearCache = async () => {
    Alert.alert(
      'Clear cache',
      'This will clear stored queue state and app preferences. You will need to re-enter the API URL.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.clear()
            pushToast('success', 'Cache cleared — restart the app')
          },
        },
      ]
    )
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.base, paddingBottom: bottomPad },
      ]}
    >
      <Text size="xl" weight="bold" style={styles.title}>Settings</Text>

      {/* Account */}
      <Section title="Account">
        <Row icon="person" label="Email" value={user?.email ?? '—'} />
        <TouchableOpacity style={styles.dangerRow} onPress={handleLogout}>
          <MaterialIcons name="logout" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger }} size="sm" weight="medium">Sign out</Text>
        </TouchableOpacity>
      </Section>

      {/* Backend */}
      <Section title="Backend connection" subtitle="Change this to your machine's LAN IP when testing with Expo Go on a real device. See README.md for details.">
        {editingUrl ? (
          <View style={styles.urlEditor}>
            <TextInput
              style={styles.urlInput}
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="http://192.168.1.x:8000"
              placeholderTextColor={Colors.textTertiary}
            />
            <View style={styles.urlButtons}>
              <Button label="Cancel" variant="ghost" onPress={() => setEditingUrl(false)} />
              <Button label="Save" onPress={handleSaveUrl} />
            </View>
          </View>
        ) : (
          <TouchableOpacity style={styles.urlRow} onPress={() => { setDraftUrl(apiUrl); setEditingUrl(true) }}>
            <MaterialIcons name="link" size={18} color={Colors.textTertiary} />
            <Text size="sm" variant="secondary" style={{ flex: 1 }} numberOfLines={1}>{apiUrl}</Text>
            <MaterialIcons name="edit" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </Section>

      {/* Playback */}
      <Section title="Playback">
        <TouchableOpacity style={styles.row} onPress={handleClearQueue}>
          <MaterialIcons name="playlist-remove" size={20} color={Colors.textSecondary} />
          <Text size="sm">Clear queue ({queue.length} {queue.length === 1 ? 'track' : 'tracks'})</Text>
        </TouchableOpacity>
      </Section>

      {/* Cache */}
      <Section title="Data">
        <TouchableOpacity style={[styles.row, styles.dangerRow]} onPress={handleClearCache}>
          <MaterialIcons name="cleaning-services" size={20} color={Colors.danger} />
          <Text size="sm" style={{ color: Colors.danger }}>Clear app cache</Text>
        </TouchableOpacity>
      </Section>

      {/* About */}
      <Section title="About">
        <Row icon="info-outline" label="App" value="MusicHub Mobile" />
        <Row icon="developer-mode" label="Backend API" value={apiUrl} />
      </Section>
    </ScrollView>
  )
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <View style={sectionStyles.container}>
      <Text
        size="xs"
        weight="semibold"
        variant="tertiary"
        style={sectionStyles.title}
      >
        {title.toUpperCase()}
      </Text>
      {subtitle && (
        <Text size="xs" variant="tertiary" style={sectionStyles.subtitle}>{subtitle}</Text>
      )}
      <View style={sectionStyles.body}>{children}</View>
    </View>
  )
}

function Row({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <MaterialIcons name={icon as any} size={20} color={Colors.textTertiary} />
      <Text size="sm" style={{ flex: 1 }}>{label}</Text>
      <Text size="sm" variant="tertiary" numberOfLines={1} style={{ maxWidth: 160 }}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { paddingHorizontal: Spacing.base },
  title: { marginBottom: Spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
    borderBottomWidth: BorderWidths.base,
    borderColor: Colors.black,
  },
  urlEditor: { gap: Spacing.sm, paddingVertical: Spacing.sm },
  urlInput: {
    backgroundColor: Colors.white,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    borderRadius: Radii.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
  },
  urlButtons: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end' },
})

const sectionStyles = StyleSheet.create({
  container: { marginBottom: Spacing.xl },
  title: {
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    marginBottom: Spacing.sm,
    lineHeight: 18,
  },
  body: {
    backgroundColor: Colors.white,
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
    paddingHorizontal: Spacing.base,
    overflow: 'hidden',
  },
})

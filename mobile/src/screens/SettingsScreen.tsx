import React, { useState, useEffect } from 'react'
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  Colors,
  Spacing,
  Radii,
  FontSizes,
  GlassElevated,
  GlassStyle,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_MARGIN,
  FontWeights,
} from '../constants/theme'
import { Text } from '../components/Text'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useAuthStore } from '../stores/authStore'
import { useToastStore } from '../stores/toastStore'
import { usePlayerStore } from '../stores/playerStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const API_URL_KEY = 'musichub_api_base_url'
const DEFAULT_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'

type Props = NativeStackScreenProps<any, 'Settings'>

/** GET /auth/me, POST /auth/logout */
export function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { user, logout } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const { queue, clearQueue } = usePlayerStore()
  const currentTrack = usePlayerStore(
    (s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)
  )
  const bottomPad =
    TAB_BAR_HEIGHT +
    (currentTrack ? MINI_PLAYER_HEIGHT + MINI_PLAYER_MARGIN : 0) +
    insets.bottom

  const [apiUrl, setApiUrl] = useState(DEFAULT_URL)
  const [editingUrl, setEditingUrl] = useState(false)
  const [draftUrl, setDraftUrl] = useState(DEFAULT_URL)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [showClearQueueConfirm, setShowClearQueueConfirm] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem(API_URL_KEY).then((v) => {
      if (v) setApiUrl(v)
    })
  }, [])

  const handleSaveUrl = async () => {
    const trimmed = draftUrl.trim().replace(/\/$/, '')
    await AsyncStorage.setItem(API_URL_KEY, trimmed)
    setApiUrl(trimmed)
    setEditingUrl(false)
    pushToast('success', 'API URL saved — restart the app for changes to take effect')
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.base, paddingBottom: bottomPad },
      ]}
    >
      {/* Profile header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatarCircle}>
          <MaterialIcons name="person" size={32} color={Colors.textSecondary} />
        </View>
        <View>
          <Text size="lg" weight="bold">
            {user?.email?.split('@')[0] ?? 'User'}
          </Text>
          <Text variant="tertiary" size="sm">
            {user?.email ?? '—'}
          </Text>
        </View>
      </View>

      {/* Account section */}
      <SettingsSection title="Account">
        <SettingsRow
          icon="person-outline"
          label="Email"
          value={user?.email ?? '—'}
        />
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => setShowLogoutConfirm(true)}
        >
          <MaterialIcons name="logout" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger }} size="sm" weight="medium">
            Sign out
          </Text>
        </TouchableOpacity>
      </SettingsSection>

      {/* Storage & Data shortcut */}
      <SettingsSection title="Storage & Data">
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('StorageData')}
        >
          <MaterialIcons name="storage" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Manage storage & history
          </Text>
          <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
        </TouchableOpacity>
      </SettingsSection>

      {/* Playback shortcut */}
      <SettingsSection title="Playback">
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('PlaybackSettings')}
        >
          <MaterialIcons name="equalizer" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Sleep timer, EQ, offline mode
          </Text>
          <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => setShowClearQueueConfirm(true)}
        >
          <MaterialIcons name="playlist-remove" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Clear queue ({queue.length} {queue.length === 1 ? 'track' : 'tracks'})
          </Text>
        </TouchableOpacity>
      </SettingsSection>

      {/* Backend connection */}
      <SettingsSection
        title="Backend"
        subtitle="Change to your machine's LAN IP when testing on a real device."
      >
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
              selectionColor={Colors.accent}
            />
            <View style={styles.urlBtns}>
              <Button label="Cancel" variant="glass" onPress={() => setEditingUrl(false)} />
              <Button label="Save" onPress={handleSaveUrl} />
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.navRow}
            onPress={() => { setDraftUrl(apiUrl); setEditingUrl(true) }}
          >
            <MaterialIcons name="link" size={18} color={Colors.textTertiary} />
            <Text size="sm" variant="secondary" style={{ flex: 1 }} numberOfLines={1}>
              {apiUrl}
            </Text>
            <MaterialIcons name="edit" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </SettingsSection>

      {/* About */}
      <SettingsSection title="About">
        <SettingsRow icon="info-outline" label="App" value="MusicHub Mobile" />
        <SettingsRow icon="developer-mode" label="Backend" value={apiUrl} />
      </SettingsSection>

      {/* Logout confirmation */}
      <ConfirmDialog
        visible={showLogoutConfirm}
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmLabel="Sign out"
        destructive
        onConfirm={() => { setShowLogoutConfirm(false); logout() }}
        onCancel={() => setShowLogoutConfirm(false)}
      />

      {/* Clear queue confirmation */}
      <ConfirmDialog
        visible={showClearQueueConfirm}
        title="Clear queue"
        message="Clear the current playback queue?"
        confirmLabel="Clear"
        destructive
        onConfirm={() => { setShowClearQueueConfirm(false); clearQueue() }}
        onCancel={() => setShowClearQueueConfirm(false)}
      />
    </ScrollView>
  )
}

// ─── Section / Row sub-components ─────────────────────────────────────────────

function SettingsSection({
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
      <Text size="xs" weight="semibold" variant="tertiary" style={sectionStyles.title}>
        {title.toUpperCase()}
      </Text>
      {subtitle && (
        <Text size="xs" variant="tertiary" style={sectionStyles.subtitle}>
          {subtitle}
        </Text>
      )}
      <View style={sectionStyles.body}>{children}</View>
    </View>
  )
}

function SettingsRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.navRow}>
      <MaterialIcons name={icon as any} size={20} color={Colors.textTertiary} />
      <Text size="sm" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text size="sm" variant="tertiary" numberOfLines={1} style={{ maxWidth: 160 }}>
        {value}
      </Text>
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  content: { paddingHorizontal: Spacing.base },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,          // was Spacing.base (16px); lg (24px) gives avatar → name more room
    marginBottom: Spacing.xl,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    ...GlassElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
  },
  // dangerRow removed — was identical to navRow; use navRow with danger-colored children instead
  urlEditor: { gap: Spacing.sm, paddingVertical: Spacing.sm },
  urlInput: {
    ...GlassElevated,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
  },
  urlBtns: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end' },
})

const sectionStyles = StyleSheet.create({
  container: { marginBottom: Spacing.xl },
  title: { letterSpacing: 0.8, marginBottom: Spacing.xs },
  subtitle: { marginBottom: Spacing.sm, lineHeight: 18 },
  body: {
    ...GlassStyle,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
    overflow: 'hidden',
  },
})

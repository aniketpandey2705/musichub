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
import { authApi } from '../api/auth'
import {
  DEFAULT_LOCAL_STREAM_URL,
  getLocalStreamUrl,
  setLocalStreamUrl,
} from '../utils/youtubeClient'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const API_URL_KEY = 'musichub_api_base_url'
const DEFAULT_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://musichub-backend-7kuk.onrender.com'

type Props = NativeStackScreenProps<any, 'Settings'>

/** GET /auth/me, PATCH /auth/me/profile, POST /auth/logout */
export function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { user, logout, updateProfile } = useAuthStore()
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
  const [streamUrl, setStreamUrl] = useState(DEFAULT_LOCAL_STREAM_URL)
  const [editingStreamUrl, setEditingStreamUrl] = useState(false)
  const [draftStreamUrl, setDraftStreamUrl] = useState(DEFAULT_LOCAL_STREAM_URL)
  const [editingProfile, setEditingProfile] = useState(false)
  const [draftName, setDraftName] = useState(user?.name ?? '')
  const [draftUsername, setDraftUsername] = useState(user?.username ?? '')
  const [draftBio, setDraftBio] = useState(user?.bio ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [showClearQueueConfirm, setShowClearQueueConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    setDraftName(user?.name ?? '')
    setDraftUsername(user?.username ?? '')
    setDraftBio(user?.bio ?? '')
  }, [user])

  const handleSaveProfile = async () => {
    setSavingProfile(true)
    try {
      await updateProfile({
        name: draftName.trim(),
        username: draftUsername.trim().replace(/^@+/, ''),
        bio: draftBio.trim(),
      })
      setEditingProfile(false)
      pushToast('success', 'Profile updated')
    } catch (e: any) {
      pushToast('error', e?.message ?? 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  useEffect(() => {
    AsyncStorage.getItem(API_URL_KEY).then((v) => {
      if (v) setApiUrl(v)
    })
    getLocalStreamUrl().then((v) => {
      setStreamUrl(v)
      setDraftStreamUrl(v)
    })
  }, [])

  const handleSaveStreamUrl = async () => {
    const updated = await setLocalStreamUrl(draftStreamUrl)
    setStreamUrl(updated)
    setEditingStreamUrl(false)
    pushToast('success', 'Stream server URL updated')
  }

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
      {/* Web-style Header */}
      <View style={styles.headerWrap}>
        <View style={styles.accentBar} />
        <Text style={styles.pageTitle}>Settings</Text>
      </View>

      {/* Profile header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>
            {(user?.name || user?.username || user?.email || 'A').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text size="lg" weight="bold">
            {user?.name || user?.username || user?.email?.split('@')[0] || 'User'}
          </Text>
          <Text variant="tertiary" size="sm">
            {user?.username ? `@${user.username}` : (user?.email ?? '—')}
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
        {editingProfile ? (
          <View style={styles.urlEditor}>
            <TextInput
              style={styles.urlInput}
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Display name"
              placeholderTextColor={Colors.textTertiary}
            />
            <TextInput
              style={styles.urlInput}
              value={draftUsername}
              onChangeText={setDraftUsername}
              autoCapitalize="none"
              placeholder="@username"
              placeholderTextColor={Colors.textTertiary}
            />
            <TextInput
              style={styles.urlInput}
              value={draftBio}
              onChangeText={setDraftBio}
              placeholder="Bio"
              placeholderTextColor={Colors.textTertiary}
            />
            <View style={styles.urlBtns}>
              <Button label="Cancel" variant="glass" onPress={() => setEditingProfile(false)} />
              <Button label="Save" onPress={handleSaveProfile} loading={savingProfile} />
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.navRow}
            onPress={() => setEditingProfile(true)}
          >
            <MaterialIcons name="edit" size={20} color={Colors.textTertiary} />
            <Text size="sm" style={{ flex: 1 }}>
              Edit profile (name, username, bio)
            </Text>
            <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => setShowLogoutConfirm(true)}
        >
          <MaterialIcons name="logout" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger }} size="sm" weight="medium">
            Sign out
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => setShowDeleteConfirm(true)}
        >
          <MaterialIcons name="delete-forever" size={20} color={Colors.danger} />
          <Text style={{ color: Colors.danger }} size="sm" weight="medium">
            Delete account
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

      {/* Stream Server (yt-dlp / Cloudflare Tunnel) */}
      <SettingsSection
        title="Stream Server (yt-dlp)"
        subtitle="Paste your laptop's LAN IP (http://...:8001) or Cloudflare Tunnel (https://....trycloudflare.com). Takes effect immediately."
      >
        {editingStreamUrl ? (
          <View style={styles.urlEditor}>
            <TextInput
              style={styles.urlInput}
              value={draftStreamUrl}
              onChangeText={setDraftStreamUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://xxxx.trycloudflare.com"
              placeholderTextColor={Colors.textTertiary}
              selectionColor={Colors.accent}
            />
            <View style={styles.urlBtns}>
              <Button label="Cancel" variant="glass" onPress={() => setEditingStreamUrl(false)} />
              <Button label="Save" onPress={handleSaveStreamUrl} />
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.navRow}
            onPress={() => { setDraftStreamUrl(streamUrl); setEditingStreamUrl(true) }}
          >
            <MaterialIcons name="graphic-eq" size={18} color={Colors.accent} />
            <Text size="sm" variant="secondary" style={{ flex: 1 }} numberOfLines={1}>
              {streamUrl || 'Not set (using backend proxy)'}
            </Text>
            <MaterialIcons name="edit" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </SettingsSection>

      {/* About & Legal */}
      <SettingsSection title="About & Legal">
        <SettingsRow icon="info-outline" label="App" value="Audixel Mobile" />
        <SettingsRow icon="developer-mode" label="Backend" value={apiUrl} />
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
        >
          <MaterialIcons name="gavel" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Terms &amp; Conditions
          </Text>
          <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
        >
          <MaterialIcons name="privacy-tip" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Privacy &amp; Open-Source Policy
          </Text>
          <MaterialIcons name="chevron-right" size={20} color={Colors.textTertiary} />
        </TouchableOpacity>
      </SettingsSection>

      {/* Delete account confirmation */}
      <ConfirmDialog
        visible={showDeleteConfirm}
        title="Delete account"
        message="This permanently deletes your account, playlists, and listening history."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          setShowDeleteConfirm(false)
          try {
            await authApi.deleteAccount()
            await logout()
          } catch (e: any) {
            pushToast('error', e?.message ?? 'Failed to delete account')
          }
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />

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
  headerWrap: {
    marginBottom: Spacing.lg,
  },
  accentBar: {
    width: 32,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.accent,
    marginBottom: Spacing.sm,
  },
  pageTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.8,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.accent,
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

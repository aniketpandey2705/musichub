import React, { useState } from 'react'
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, FontSizes } from '../constants/theme'
import { Text } from '../components/Text'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'Legal'>

export function LegalScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets()
  const initialTab = route.params?.tab === 'privacy' ? 'privacy' : 'terms'
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy'>(initialTab)

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={10}
        >
          <MaterialIcons name="arrow-back" size={20} color={Colors.textSecondary} />
          <Text size="sm" weight="semibold" variant="secondary">
            Back
          </Text>
        </TouchableOpacity>
        <Text size="xs" weight="semibold" variant="tertiary" style={styles.badge}>
          AUDIXEL · MIT LICENSE
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
      >
        <Text size="2xl" weight="bold" style={styles.heading}>
          {activeTab === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
        </Text>

        {/* Minimal Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            onPress={() => setActiveTab('terms')}
            style={[styles.tab, activeTab === 'terms' && styles.tabActive]}
          >
            <Text
              size="xs"
              weight="semibold"
              style={{ color: activeTab === 'terms' ? Colors.accent : Colors.textTertiary }}
            >
              Terms & Conditions
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('privacy')}
            style={[styles.tab, activeTab === 'privacy' && styles.tabActive]}
          >
            <Text
              size="xs"
              weight="semibold"
              style={{ color: activeTab === 'privacy' ? Colors.accent : Colors.textTertiary }}
            >
              Privacy Policy
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'terms' ? (
          <View style={styles.sections}>
            <Section
              title="1. Open-Source Software"
              body="Audixel is a free, open-source project released under the MIT License for personal and educational use."
            />
            <Section
              title="2. No Copyright Infringement"
              body="Audixel does not sponsor, host, distribute, or encourage illegal copyright infringement or piracy. Users are solely responsible for ensuring they have the legal right to access any media played through the application."
            />
            <Section
              title="3. Experience Player & Analytics Only"
              body="Audixel acts purely as an experience-based music player (synchronized lyrics, visual themes, and playback controls) paired with personal listening analytics (play history, favorites, and top artists)."
            />
            <Section
              title="4. Open-Source Tools Only"
              body="Built exclusively using open-source tools and libraries — React Native, Expo, FastAPI, SQLAlchemy, FFmpeg, and yt-dlp."
            />
            <Section
              title="5. Warranty Disclaimer"
              body='This software is provided "as is" under the MIT License, without warranty of any kind.'
            />
          </View>
        ) : (
          <View style={styles.sections}>
            <Section
              title="1. Local Preferences"
              body="Playback preferences, cached audio, and offline downloads are stored locally on your device."
            />
            <Section
              title="2. Personal Analytics"
              body="Listening history, favorites, and playlists are used strictly to power your personal in-app analytics. No third-party ads or tracking SDKs are included."
            />
            <Section
              title="3. Account & Data Control"
              body="Account details (email, name, username) are used only for authentication and profile display. You can reset your listening data or delete your account at any time in Settings."
            />
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.section}>
      <Text size="sm" weight="semibold" style={styles.sectionTitle}>
        {title}
      </Text>
      <Text size="sm" variant="secondary" style={styles.sectionBody}>
        {body}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: { letterSpacing: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  heading: {
    marginBottom: Spacing.lg,
  },
  tabs: {
    flexDirection: 'row',
    gap: Spacing.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
    marginBottom: Spacing.xl,
  },
  tab: {
    paddingBottom: Spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: Colors.accent,
  },
  sections: {
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.xs,
  },
  sectionTitle: {
    color: Colors.textPrimary,
  },
  sectionBody: {
    lineHeight: 22,
  },
})

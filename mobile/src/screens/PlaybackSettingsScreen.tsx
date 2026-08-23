import React, { useState, useEffect, useRef } from 'react'
import {
  View,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { MaterialIcons } from '@expo/vector-icons'
import {
  Colors,
  Spacing,
  Radii,
  GlassStyle,
  GlassElevated,
  FontWeights,
} from '../constants/theme'
import { Text } from '../components/Text'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const SLEEP_TIMER_KEY = 'musichub_sleep_timer_minutes'
const OFFLINE_MODE_KEY = 'musichub_offline_mode'
const SLEEP_OPTIONS = [15, 30, 45, 60, 90] // minutes

type Props = NativeStackScreenProps<any, 'PlaybackSettings'>

/**
 * Playback settings screen.
 * Frontend-only features: sleep timer, offline mode toggle.
 * Sleep timer pauses playback after N minutes using a setTimeout.
 */
export function PlaybackSettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const { pause, shuffle, repeat, cycleRepeat, toggleShuffle } = usePlayerStore()
  const pushToast = useToastStore((s) => s.pushToast)

  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null)
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null)
  const [offlineMode, setOfflineMode] = useState(false)

  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    AsyncStorage.getItem(SLEEP_TIMER_KEY).then((v) => {
      if (v) setSleepMinutes(parseInt(v, 10))
    })
    AsyncStorage.getItem(OFFLINE_MODE_KEY).then((v) => {
      if (v === 'true') setOfflineMode(true)
    })
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current)
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [])

  const startSleepTimer = (minutes: number) => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current)
    if (countdownRef.current) clearInterval(countdownRef.current)

    const totalSeconds = minutes * 60
    setSleepRemaining(totalSeconds)

    countdownRef.current = setInterval(() => {
      setSleepRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(countdownRef.current!)
          return null
        }
        return prev - 1
      })
    }, 1000)

    sleepTimerRef.current = setTimeout(() => {
      pause()
      pushToast('info', 'Sleep timer: playback paused')
      setSleepMinutes(null)
      setSleepRemaining(null)
    }, totalSeconds * 1000)

    setSleepMinutes(minutes)
    AsyncStorage.setItem(SLEEP_TIMER_KEY, String(minutes))
  }

  const cancelSleepTimer = () => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current)
    if (countdownRef.current) clearInterval(countdownRef.current)
    setSleepMinutes(null)
    setSleepRemaining(null)
    AsyncStorage.removeItem(SLEEP_TIMER_KEY)
    pushToast('info', 'Sleep timer cancelled')
  }

  const handleOfflineToggle = (value: boolean) => {
    setOfflineMode(value)
    AsyncStorage.setItem(OFFLINE_MODE_KEY, String(value))
    pushToast('info', value ? 'Offline mode enabled' : 'Offline mode disabled')
  }

  const formatRemaining = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${String(sec).padStart(2, '0')}`
  }

  const repeatLabel: Record<string, string> = {
    none: 'Off',
    all: 'All',
    one: 'One',
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.base },
      ]}
    >
      {/* Sleep Timer */}
      <Section title="Sleep Timer">
        {sleepMinutes ? (
          <View style={styles.activeTimerRow}>
            <MaterialIcons name="timer" size={20} color={Colors.accent} />
            <View style={{ flex: 1 }}>
              <Text size="sm" weight="medium">
                Pausing in{' '}
                <Text style={{ color: Colors.accent }}>
                  {sleepRemaining ? formatRemaining(sleepRemaining) : `${sleepMinutes} min`}
                </Text>
              </Text>
            </View>
            <TouchableOpacity onPress={cancelSleepTimer} hitSlop={8}>
              <MaterialIcons name="close" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.pillRow}>
            {SLEEP_OPTIONS.map((m) => (
              <TouchableOpacity
                key={m}
                style={styles.pill}
                onPress={() => startSleepTimer(m)}
              >
                <Text size="sm" weight="medium">
                  {m}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Section>

      {/* Offline mode */}
      <Section title="Offline Mode" subtitle="When enabled, only downloaded songs will play.">
        <View style={styles.switchRow}>
          <MaterialIcons name="wifi-off" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Offline mode
          </Text>
          <Switch
            value={offlineMode}
            onValueChange={handleOfflineToggle}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: Colors.accent }}
            thumbColor={offlineMode ? Colors.accentInk : Colors.textTertiary}
            ios_backgroundColor="rgba(255,255,255,0.15)"
          />
        </View>
      </Section>

      {/* Playback defaults */}
      <Section title="Defaults">
        <View style={styles.switchRow}>
          <MaterialIcons name="shuffle" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Shuffle by default
          </Text>
          <Switch
            value={shuffle}
            onValueChange={toggleShuffle}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: Colors.accent }}
            thumbColor={shuffle ? Colors.accentInk : Colors.textTertiary}
            ios_backgroundColor="rgba(255,255,255,0.15)"
          />
        </View>
        <TouchableOpacity style={styles.navRow} onPress={cycleRepeat}>
          <MaterialIcons name="repeat" size={20} color={Colors.textTertiary} />
          <Text size="sm" style={{ flex: 1 }}>
            Repeat
          </Text>
          <Text size="sm" variant="tertiary">
            {repeatLabel[repeat] ?? 'Off'}
          </Text>
        </TouchableOpacity>
      </Section>

      <Text variant="tertiary" size="xs" style={styles.footer}>
        Sleep timer and offline mode are device-local settings and are not synced with the server.
      </Text>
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
    <View style={styles.section}>
      <Text size="xs" weight="semibold" variant="tertiary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </Text>
      {subtitle && (
        <Text size="xs" variant="tertiary" style={styles.sectionSubtitle}>
          {subtitle}
        </Text>
      )}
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
  sectionSubtitle: { lineHeight: 18 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,   // was Spacing.sm + 2; now matches navRow height
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
  },
  pillRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    flexWrap: 'wrap',
  },
  pill: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
    ...GlassElevated,
  },
  activeTimerRow: {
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

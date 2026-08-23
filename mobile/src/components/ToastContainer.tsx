import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, FontWeights, Shadows } from '../constants/theme'
import { useToastStore, type ToastKind } from '../stores/toastStore'
import { Text } from './Text'

const TOAST_DURATION = 3000

function ToastItem({ id, kind, message }: { id: string; kind: ToastKind; message: string }) {
  const dismissToast = useToastStore((s) => s.dismissToast)
  const translateY = useRef(new Animated.Value(30)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    // Slide in from below
    Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start()

    const timer = setTimeout(() => {
      // Slide out upward (feels natural — toast slides toward where it came from)
      Animated.parallel([
        Animated.timing(translateY, { toValue: -20, duration: 220, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(() => dismissToast(id))
    }, TOAST_DURATION)

    return () => clearTimeout(timer)
  }, [id, dismissToast, translateY, opacity])

  const iconName: Record<ToastKind, keyof typeof MaterialIcons.glyphMap> = {
    success: 'check-circle',
    error: 'error',
    info: 'info',
  }

  const iconColor: Record<ToastKind, string> = {
    success: Colors.success,
    error: Colors.danger,
    info: Colors.accent,
  }

  return (
    <Animated.View style={[styles.toast, { opacity, transform: [{ translateY }] }]}>
      <MaterialIcons name={iconName[kind]} size={18} color={iconColor[kind]} />
      <Text size="sm" style={styles.message} numberOfLines={2}>
        {message}
      </Text>
    </Animated.View>
  )
}

export function ToastContainer() {
  const insets = useSafeAreaInsets()
  const toasts = useToastStore((s) => s.toasts)

  if (toasts.length === 0) return null

  return (
    <View style={[styles.container, { bottom: insets.bottom + 90 }]} pointerEvents="none">
      {toasts.map((t) => (
        <ToastItem key={t.id} id={t.id} kind={t.kind} message={t.message} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    zIndex: 9999,
    gap: Spacing.xs,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(20,20,30,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    maxWidth: 340,
    ...Shadows.float,
  },
  message: {
    color: Colors.textPrimary,
    flex: 1,
    fontWeight: FontWeights.medium,
  },
})

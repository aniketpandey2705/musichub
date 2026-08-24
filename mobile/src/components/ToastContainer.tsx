import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Shadows } from '../constants/theme'
import { useToastStore, type ToastKind } from '../stores/toastStore'
import { Text } from './Text'

const TOAST_DURATION = 2200

function ToastItem({ id, kind, message }: { id: string; kind: ToastKind; message: string }) {
  const dismissToast = useToastStore((s) => s.dismissToast)
  const translateY = useRef(new Animated.Value(-30)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    // Smooth spring drop down from top
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, bounciness: 4, speed: 22, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start()

    const timer = setTimeout(() => {
      // Retract back up smoothly
      Animated.parallel([
        Animated.timing(translateY, { toValue: -24, duration: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => dismissToast(id))
    }, TOAST_DURATION)

    return () => clearTimeout(timer)
  }, [id, dismissToast, translateY, opacity])

  const iconName: Record<ToastKind, keyof typeof MaterialIcons.glyphMap> = {
    success: 'check-circle',
    error: 'error-outline',
    info: 'info-outline',
  }

  const iconColor: Record<ToastKind, string> = {
    success: Colors.accent,
    error: Colors.danger,
    info: Colors.accent,
  }

  return (
    <Animated.View style={[styles.toastPill, { opacity, transform: [{ translateY }] }]}>
      <MaterialIcons name={iconName[kind]} size={16} color={iconColor[kind]} />
      <Text size="xs" weight="semibold" style={styles.messageText} numberOfLines={1}>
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
    <View style={[styles.container, { top: insets.top + 8 }]} pointerEvents="none">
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
    gap: 6,
    alignItems: 'center',
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E1E2A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: 320,
    ...Shadows.subtle,
  },
  messageText: {
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
})

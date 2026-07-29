import React from 'react'
import { View, StyleSheet, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useToastStore } from '../stores/toastStore'
import { Colors, Radii, Spacing, FontSizes } from '../constants/theme'
import { Text } from './Text'
import { MINI_PLAYER_HEIGHT, TAB_BAR_HEIGHT } from '../constants/theme'

const KIND_COLORS = {
  success: Colors.success,
  error:   Colors.danger,
  info:    Colors.accent,
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismissToast)
  const insets = useSafeAreaInsets()

  if (!toasts.length) return null

  return (
    <View style={[styles.container, { bottom: TAB_BAR_HEIGHT + MINI_PLAYER_HEIGHT + insets.bottom + 8 }]}>
      {toasts.map((t) => (
        <TouchableOpacity
          key={t.id}
          onPress={() => dismiss(t.id)}
          activeOpacity={0.85}
          style={[styles.toast, { borderLeftColor: KIND_COLORS[t.kind] }]}
        >
          <Text size="sm" style={{ color: Colors.textPrimary }}>{t.message}</Text>
        </TouchableOpacity>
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
    pointerEvents: 'box-none',
  },
  toast: {
    backgroundColor: Colors.bgElevated,
    borderRadius: Radii.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
  },
})

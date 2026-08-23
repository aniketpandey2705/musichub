import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Shadows } from '../constants/theme'
import { Text } from './Text'

export type ServiceStatus = 'online' | 'no_internet' | 'degraded'

interface Props {
  status: ServiceStatus
}

/**
 * Global top banner — shown app-wide via a top-level provider.
 * Appears only when status is not 'online'.
 * Tied to /health and /ytdlp-health check results.
 */
export function ServiceStatusBanner({ status }: Props) {
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(-60)).current

  const isVisible = status !== 'online'

  useEffect(() => {
    Animated.spring(translateY, {
      toValue: isVisible ? 0 : -60,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start()
  }, [isVisible, translateY])

  const config: Record<Exclude<ServiceStatus, 'online'>, { icon: keyof typeof MaterialIcons.glyphMap; color: string; label: string }> = {
    no_internet: {
      icon: 'wifi-off',
      color: Colors.danger,
      label: 'No internet connection',
    },
    degraded: {
      icon: 'warning-amber',
      color: Colors.warning,
      label: 'Service is experiencing issues',
    },
  }

  const cfg = status !== 'online' ? config[status] : null

  return (
    <Animated.View
      style={[
        styles.banner,
        { paddingTop: insets.top + Spacing.xs },
        { transform: [{ translateY }] },
      ]}
      pointerEvents="none"
    >
      {cfg && (
        <View style={[styles.inner, { borderColor: `${cfg.color}40` }]}>
          <MaterialIcons name={cfg.icon} size={14} color={cfg.color} />
          <Text size="xs" style={{ color: cfg.color }}>
            {cfg.label}
          </Text>
        </View>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9998,
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xs,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: 'rgba(14,14,22,0.92)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs + 2,
    ...Shadows.float,
  },
})

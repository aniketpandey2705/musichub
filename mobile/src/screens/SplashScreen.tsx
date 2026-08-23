import React, { useEffect, useRef } from 'react'
import { View, StyleSheet, Animated } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, FontSizes, FontWeights } from '../constants/theme'
import { Text } from '../components/Text'

/**
 * Splash screen shown while the auth session is being checked.
 * No tab bar. Replaces the white flash on startup.
 * Frontend-only — displayed while useAuthStore.initialize() runs.
 */
export function SplashScreen() {
  const scale = useRef(new Animated.Value(0.85)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 60, friction: 10 }),
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start()
  }, [scale, opacity])

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.logoWrap, { opacity, transform: [{ scale }] }]}>
        {/* Glow ring */}
        <View style={styles.glowRing} />
        <MaterialIcons name="album" size={64} color={Colors.accent} />
        <Text style={styles.brand} weight="extrabold">
          MusicHub
        </Text>
        <Text variant="tertiary" size="sm">
          Loading…
        </Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    alignItems: 'center',
    gap: 12,
  },
  glowRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(198,241,53,0.08)',
    top: -28,
  },
  brand: {
    fontSize: FontSizes['2xl'],
    color: Colors.textPrimary,
    fontWeight: FontWeights.extrabold,
    letterSpacing: -0.5,
  },
})

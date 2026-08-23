import React from 'react'
import { TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native'
import { Colors, GlassElevated, Radii } from '../constants/theme'

interface Props {
  children: React.ReactNode
  onPress?: () => void
  size?: number
  style?: ViewStyle
  variant?: 'glass' | 'plain'
}

/**
 * Circular icon button — glass variant for secondary actions (back, more, etc.)
 * Plain variant for transport controls in the player.
 */
export function IconButton({ children, onPress, size = 40, style, variant = 'plain' }: Props) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'glass' && styles.glass,
        style,
      ]}
    >
      {children}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glass: {
    ...GlassElevated,
  },
})

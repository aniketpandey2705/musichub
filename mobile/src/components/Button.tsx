import React from 'react'
import {
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  type ViewStyle,
  type TextStyle,
} from 'react-native'
import { Colors, Radii, Spacing, FontSizes, FontWeights, GlassElevated } from '../constants/theme'
import { Text } from './Text'

export type ButtonVariant = 'primary' | 'glass' | 'ghost' | 'danger'

interface Props {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  loading?: boolean
  disabled?: boolean
  fullWidth?: boolean
  size?: 'sm' | 'md' | 'lg'
  style?: ViewStyle
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  size = 'md',
  style,
}: Props) {
  const isDisabled = disabled || loading

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
      style={[
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? Colors.accentInk : Colors.accent}
        />
      ) : (
        <Text
          style={[
            styles.label,
            labelColors[variant],
            size === 'sm' && { fontSize: FontSizes.xs },
            size === 'lg' && { fontSize: FontSizes.md },
          ]}
          weight="semibold"
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  )
}

const labelColors: Record<ButtonVariant, TextStyle> = {
  primary: { color: Colors.accentInk },
  glass: { color: Colors.textPrimary },
  ghost: { color: Colors.accent },
  danger: { color: Colors.danger },
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: { alignSelf: 'stretch' },

  // Variants
  primary: {
    backgroundColor: Colors.accent,
  },
  glass: {
    ...GlassElevated,
  },
  ghost: {
    backgroundColor: Colors.transparent,
  },
  danger: {
    backgroundColor: Colors.dangerMuted,
    borderWidth: 1,
    borderColor: Colors.danger,
  },

  // Sizes
  size_sm: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs + 2, minHeight: 36 },
  size_md: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm + 2, minHeight: 44 },
  size_lg: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base, minHeight: 52 },

  disabled: { opacity: 0.45 },
  label: { fontSize: FontSizes.sm, fontWeight: FontWeights.semibold },
})

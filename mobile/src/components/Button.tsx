import React from 'react'
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native'
import { Colors, Radii, FontSizes, FontWeights, Spacing } from '../constants/theme'
import { Text } from './Text'

interface Props {
  label: string
  onPress: () => void
  variant?: 'primary' | 'ghost' | 'danger'
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
  textStyle?: TextStyle
  fullWidth?: boolean
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  textStyle,
  fullWidth = false,
}: Props) {
  const isDisabled = disabled || loading
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
      style={[
        styles.base,
        variantStyles[variant],
        isDisabled && styles.disabled,
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' ? Colors.accentInk : Colors.textPrimary}
          size="small"
        />
      ) : (
        <Text
          size="sm"
          weight="semibold"
          style={[
            { color: variant === 'primary' ? Colors.accentInk : variant === 'danger' ? Colors.danger : Colors.textPrimary },
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.xs,
    minHeight: 44,
  },
  fullWidth: { alignSelf: 'stretch' },
  disabled: { opacity: 0.5 },
})

const variantStyles: Record<string, ViewStyle> = {
  primary: { backgroundColor: Colors.accent },
  ghost: { backgroundColor: Colors.bgSurface, borderWidth: 1, borderColor: Colors.borderDefault },
  danger: { backgroundColor: Colors.bgSurface, borderWidth: 1, borderColor: Colors.danger },
}

import React from 'react'
import {
  Pressable,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native'
import { Colors, Radii, FontSizes, FontWeights, Spacing, BorderWidths, Shadows } from '../constants/theme'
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
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        isDisabled && styles.disabled,
        fullWidth && styles.fullWidth,
        style,
        pressed && !isDisabled && {
          transform: [{ translateX: 1 }, { translateY: 1 }],
          shadowOffset: { width: 1, height: 1 }, // compress shadow
        }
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
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.base,
    borderRadius: Radii.base,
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
  primary: { backgroundColor: Colors.accent, borderWidth: BorderWidths.base, borderColor: Colors.black, ...Shadows.base },
  ghost: { backgroundColor: Colors.bgSurface, borderWidth: BorderWidths.base, borderColor: Colors.borderDefault },
  danger: { backgroundColor: Colors.bgSurface, borderWidth: BorderWidths.base, borderColor: Colors.black },
}

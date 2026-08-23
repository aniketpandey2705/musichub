import React from 'react'
import {
  Text as RNText,
  StyleSheet,
  type TextProps,
  type TextStyle,
} from 'react-native'
import { Colors, FontSizes, FontWeights } from '../constants/theme'

type SizeKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'
type WeightKey = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold' | 'black'

type Variant = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger' | 'success'

interface Props extends TextProps {
  size?: SizeKey
  weight?: WeightKey
  variant?: Variant
  tabular?: boolean
}

export function Text({
  size = 'md',
  weight = 'regular',
  variant = 'primary',
  tabular = false,
  style,
  children,
  ...rest
}: Props) {
  return (
    <RNText
      style={[
        styles.base,
        { fontSize: FontSizes[size] },
        { fontWeight: FontWeights[weight] },
        variantColors[variant],
        tabular && styles.tabular,
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  )
}

const variantColors: Record<Variant, TextStyle> = {
  primary: { color: Colors.textPrimary },
  secondary: { color: Colors.textSecondary },
  tertiary: { color: Colors.textTertiary },
  accent: { color: Colors.accent },
  danger: { color: Colors.danger },
  success: { color: Colors.success },
}

const styles = StyleSheet.create({
  base: {
    color: Colors.textPrimary,
    fontFamily: 'System',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
})

import React from 'react'
import { Text as RNText, TextStyle, StyleSheet } from 'react-native'
import { Colors, FontSizes, FontWeights } from '../constants/theme'

interface Props extends React.ComponentProps<typeof RNText> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger'
  size?: keyof typeof FontSizes
  weight?: keyof typeof FontWeights
}

export function Text({
  variant = 'primary',
  size = 'base',
  weight = 'regular',
  style,
  ...props
}: Props) {
  return (
    <RNText
      style={[
        styles.base,
        { color: colorMap[variant], fontSize: FontSizes[size], fontWeight: FontWeights[weight] },
        style,
      ]}
      {...props}
    />
  )
}

const colorMap: Record<string, string> = {
  primary:   Colors.textPrimary,
  secondary: Colors.textSecondary,
  tertiary:  Colors.textTertiary,
  accent:    Colors.accent,
  danger:    Colors.danger,
}

const styles = StyleSheet.create({
  base: {
    fontFamily: undefined, // system font — Inter would require expo-font loading
  },
})

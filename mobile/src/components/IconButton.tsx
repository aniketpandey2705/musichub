import React from 'react'
import { TouchableOpacity, StyleSheet, ViewStyle } from 'react-native'
import { Colors } from '../constants/theme'

interface Props {
  onPress: () => void
  children: React.ReactNode
  disabled?: boolean
  style?: ViewStyle
  hitSlop?: number
}

export function IconButton({ onPress, children, disabled, style, hitSlop = 8 }: Props) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.65}
      hitSlop={{ top: hitSlop, bottom: hitSlop, left: hitSlop, right: hitSlop }}
      style={[styles.btn, disabled && styles.disabled, style]}
    >
      {children}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 32,
    minHeight: 32,
  },
  disabled: {
    opacity: 0.35,
  },
})

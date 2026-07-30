import React from 'react'
import { Pressable, StyleSheet, ViewStyle } from 'react-native'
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
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={{ top: hitSlop, bottom: hitSlop, left: hitSlop, right: hitSlop }}
      style={({ pressed }) => [
        styles.btn,
        disabled && styles.disabled,
        style,
        pressed && !disabled && {
          transform: [{ translateX: 2 }, { translateY: 2 }],
        }
      ]}
    >
      {children}
    </Pressable>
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

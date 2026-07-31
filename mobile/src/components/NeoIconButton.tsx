import React from 'react'
import { Pressable, StyleSheet, ViewStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, BorderWidths, Radii, Shadows } from '../constants/theme'

interface Props {
  icon: keyof typeof MaterialIcons.glyphMap
  onPress: () => void
  color?: string // Semantic color (e.g. #F43F5E)
  isActive?: boolean
  disabled?: boolean
  style?: ViewStyle
  size?: number
  iconSize?: number
}

export function NeoIconButton({ icon, onPress, color, isActive, disabled, style, size = 44, iconSize = 24 }: Props) {
  const bgColor = isActive && color ? color : Colors.white
  const iconColor = isActive ? Colors.white : Colors.black

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { 
          width: size, 
          height: size,
          backgroundColor: bgColor 
        },
        style,
        disabled && styles.disabled,
        pressed && !disabled && {
          transform: [{ translateX: 2 }, { translateY: 2 }],
          shadowOffset: { width: 1, height: 1 },
          backgroundColor: color || Colors.bgBase,
        }
      ]}
    >
      {({ pressed }) => (
        <MaterialIcons 
          name={icon} 
          size={iconSize} 
          color={pressed && color ? Colors.white : iconColor} 
        />
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.base,
    borderWidth: BorderWidths.base,
    borderColor: Colors.black,
    ...Shadows.base,
  },
  disabled: {
    opacity: 0.5,
  },
})

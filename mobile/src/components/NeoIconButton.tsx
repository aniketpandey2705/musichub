import React from 'react'
import { TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, GlassElevated, Radii } from '../constants/theme'

interface Props {
  icon: keyof typeof MaterialIcons.glyphMap
  onPress?: () => void
  size?: number
  buttonSize?: number
  color?: string
  isActive?: boolean
  style?: ViewStyle
}

/**
 * Circular glass icon button — used for action buttons in player and rows.
 * Active state uses the provided color as fill; default is glass.
 */
export function NeoIconButton({
  icon,
  onPress,
  size = 22,
  buttonSize = 40,
  color = Colors.textSecondary,
  isActive = false,
  style,
}: Props) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        styles.base,
        { width: buttonSize, height: buttonSize, borderRadius: buttonSize / 2 },
        isActive ? { backgroundColor: `${color}25`, borderColor: `${color}50` } : styles.glass,
        style,
      ]}
    >
      <MaterialIcons name={icon} size={size} color={isActive ? color : Colors.textSecondary} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  glass: {
    ...GlassElevated,
  },
})

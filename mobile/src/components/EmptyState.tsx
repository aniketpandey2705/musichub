import React from 'react'
import { View, StyleSheet } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, FontSizes } from '../constants/theme'
import { Text } from './Text'

interface Props {
  icon?: keyof typeof MaterialIcons.glyphMap
  title: string
  subtitle?: string
}

export function EmptyState({ icon = 'music-off', title, subtitle }: Props) {
  return (
    <View style={styles.container}>
      <MaterialIcons name={icon} size={48} color={Colors.textTertiary} style={styles.icon} />
      <Text size="md" weight="semibold" style={styles.title}>{title}</Text>
      {subtitle && (
        <Text variant="tertiary" size="sm" style={styles.subtitle}>{subtitle}</Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
  },
  icon: { marginBottom: Spacing.base },
  title: {
    textAlign: 'center',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  subtitle: { textAlign: 'center', lineHeight: 20 },
})

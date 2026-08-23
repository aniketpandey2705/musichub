import React from 'react'
import { View, StyleSheet } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing } from '../constants/theme'
import { Text } from './Text'

interface Props {
  icon?: keyof typeof MaterialIcons.glyphMap
  title: string
  subtitle?: string
  action?: React.ReactNode
}

export function EmptyState({ icon = 'inbox', title, subtitle, action }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <MaterialIcons name={icon} size={48} color={Colors.textTertiary} />
      </View>
      <Text size="lg" weight="semibold" style={styles.title}>
        {title}
      </Text>
      {subtitle && (
        <Text variant="tertiary" size="sm" style={styles.subtitle}>
          {subtitle}
        </Text>
      )}
      {action && <View style={styles.actionWrap}>{action}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing['2xl'],
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.bgSurface,   // ← was rgba(255,255,255,0.06); now uses theme token
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  title: { color: Colors.textPrimary, textAlign: 'center' },
  subtitle: { textAlign: 'center', lineHeight: 20 },
  actionWrap: { marginTop: Spacing.base },
})

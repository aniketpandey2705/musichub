import React from 'react'
import {
  Modal,
  View,
  TouchableWithoutFeedback,
  StyleSheet,
} from 'react-native'
import { Colors, Radii, Spacing, Shadows } from '../constants/theme'
import { Text } from './Text'
import { Button } from './Button'

interface Props {
  visible: boolean
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Dark glass confirmation dialog — replaces Alert.alert for destructive actions.
 * Used for: delete playlist, clear history, remove download.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <TouchableWithoutFeedback onPress={onCancel}>
        <View style={styles.overlay} />
      </TouchableWithoutFeedback>

      <View style={styles.centeredBox} pointerEvents="box-none">
        <View style={styles.dialog}>
          <Text size="lg" weight="semibold" style={styles.title}>
            {title}
          </Text>
          {message ? (
            <Text variant="secondary" size="sm" style={styles.message}>
              {message}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Button
              label={cancelLabel}
              variant="glass"
              onPress={onCancel}
              style={styles.btn}
            />
            <Button
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              style={styles.btn}
            />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.bgOverlay,
  },
  centeredBox: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.bgSheet,   // ← was rgba(22,22,34,0.97); now uses theme token
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    width: '100%',
    gap: Spacing.base,                  // was Spacing.sm (cramped); base gives better hierarchy
    ...Shadows.float,
  },
  title: { color: Colors.textPrimary },
  message: { lineHeight: 20 },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  btn: { flex: 1 },
})

import React, { useState } from 'react'
import {
  View,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import { Colors, Spacing, Radii, FontSizes, GlassElevated } from '../constants/theme'
import { useToastStore } from '../stores/toastStore'
import { Button } from '../components/Button'
import { Text } from '../components/Text'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'ForgotPassword'>

type Stage = 'email' | 'sent'

/**
 * Forgot/Reset Password screen.
 * Frontend-only — no current backend endpoint for password reset.
 * Shows email entry then a confirmation state.
 */
export function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [stage, setStage] = useState<Stage>('email')
  const pushToast = useToastStore((s) => s.pushToast)

  const handleSubmit = async () => {
    if (!email.trim()) {
      pushToast('error', 'Enter your email address')
      return
    }
    setLoading(true)
    // Simulate async request — no backend endpoint yet
    await new Promise((r) => setTimeout(r, 1200))
    setLoading(false)
    setStage('sent')
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + Spacing.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Back button */}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.textSecondary} />
        </TouchableOpacity>

        {stage === 'email' ? (
          <>
            <View style={styles.iconWrap}>
              <MaterialIcons name="lock-reset" size={44} color={Colors.accent} />
            </View>
            <Text size="2xl" weight="bold" style={styles.heading}>
              Forgot your password?
            </Text>
            <Text variant="secondary" size="sm" style={styles.subtitle}>
              Enter your email and we'll send you a reset link.
            </Text>

            <View style={styles.form}>
              <View style={styles.field}>
                <Text size="xs" weight="medium" variant="secondary" style={styles.label}>
                  Email
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor={Colors.textTertiary}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <Button
                label="Send reset link"
                onPress={handleSubmit}
                loading={loading}
                fullWidth
                size="lg"
              />
            </View>
          </>
        ) : (
          /* Confirmation state */
          <View style={styles.confirmWrap}>
            <View style={styles.successCircle}>
              <MaterialIcons name="mark-email-read" size={44} color={Colors.success} />
            </View>
            <Text size="xl" weight="bold" style={styles.heading}>
              Check your inbox
            </Text>
            <Text variant="secondary" size="sm" style={styles.subtitle}>
              We've sent a password reset link to{'\n'}
              <Text weight="medium" style={{ color: Colors.textPrimary }}>
                {email}
              </Text>
            </Text>
            <Button
              label="Back to Sign In"
              onPress={() => navigation.navigate('Login')}
              variant="glass"
              fullWidth
              style={{ marginTop: Spacing.xl }}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  container: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['3xl'],
  },
  backBtn: { marginBottom: Spacing.xl },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(198,241,53,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  heading: {
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: { lineHeight: 22, marginBottom: Spacing.xl },
  form: { gap: Spacing.base },
  field: { gap: Spacing.xs },
  label: { letterSpacing: 0.5, marginLeft: Spacing.xs },
  input: {
    ...GlassElevated,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 4,
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    minHeight: 48,
  },
  confirmWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing['2xl'],
  },
  successCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(74,222,128,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.base,
  },
})

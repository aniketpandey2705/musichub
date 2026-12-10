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
import { useAuthStore } from '../stores/authStore'
import { useToastStore } from '../stores/toastStore'
import { Button } from '../components/Button'
import { Text } from '../components/Text'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type Props = NativeStackScreenProps<any, 'Signup'>

/** Maps to POST /auth/signup */
export function SignupScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const { signup } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)

  const handleSignup = async () => {
    if (!email.trim() || !password) {
      pushToast('error', 'Please fill in email and password')
      return
    }
    if (password !== confirm) {
      pushToast('error', 'Passwords do not match')
      return
    }
    if (password.length < 6) {
      pushToast('error', 'Password must be at least 6 characters')
      return
    }
    if (!acceptedTerms) {
      pushToast('error', 'Please agree to the Terms & Conditions and Privacy Policy')
      return
    }
    setLoading(true)
    try {
      const cleanName = name.trim() || undefined
      const cleanUsername = username.trim().replace(/^@+/, '') || undefined
      await signup(email.trim().toLowerCase(), password, cleanName, cleanUsername)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Sign up failed'
      pushToast('error', msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing['3xl'] },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoArea}>
          <View style={styles.glowRing} />
          <MaterialIcons name="album" size={52} color={Colors.accent} />
          <Text size="2xl" weight="extrabold" style={styles.brand}>
            Audixel
          </Text>
          <Text variant="tertiary" size="sm">
            Create your account
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.row}>
            <View style={[styles.field, styles.halfField]}>
              <Text size="xs" weight="medium" variant="secondary" style={styles.label}>
                Name
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Your name"
                placeholderTextColor={Colors.textTertiary}
                value={name}
                onChangeText={setName}
                maxLength={80}
              />
            </View>

            <View style={[styles.field, styles.halfField]}>
              <Text size="xs" weight="medium" variant="secondary" style={styles.label}>
                Username
              </Text>
              <TextInput
                style={styles.input}
                placeholder="@username"
                placeholderTextColor={Colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                maxLength={40}
              />
            </View>
          </View>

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

          <View style={styles.field}>
            <Text size="xs" weight="medium" variant="secondary" style={styles.label}>
              Password
            </Text>
            <View>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Min. 6 characters"
                placeholderTextColor={Colors.textTertiary}
                secureTextEntry={!showPass}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPass((v) => !v)}
                style={styles.eyeBtn}
                hitSlop={8}
              >
                <MaterialIcons
                  name={showPass ? 'visibility-off' : 'visibility'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.field}>
            <Text size="xs" weight="medium" variant="secondary" style={styles.label}>
              Confirm password
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Re-enter password"
              placeholderTextColor={Colors.textTertiary}
              secureTextEntry={!showPass}
              value={confirm}
              onChangeText={setConfirm}
            />
          </View>

          {/* Terms & Privacy Policy Checkbox */}
          <TouchableOpacity
            onPress={() => setAcceptedTerms((v) => !v)}
            style={styles.termsRow}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
              {acceptedTerms && <MaterialIcons name="check" size={14} color="#fff" />}
            </View>
            <Text size="xs" variant="secondary" style={styles.termsText}>
              I agree to the{' '}
              <Text
                size="xs"
                weight="semibold"
                style={styles.linkText}
                onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
              >
                Terms &amp; Conditions
              </Text>{' '}
              and{' '}
              <Text
                size="xs"
                weight="semibold"
                style={styles.linkText}
                onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
              >
                Privacy Policy
              </Text>
              .
            </Text>
          </TouchableOpacity>

          <Button
            label="Create account"
            onPress={handleSignup}
            loading={loading}
            fullWidth
            size="lg"
            style={styles.submitBtn}
          />
        </View>

        <View style={styles.footer}>
          <Text variant="tertiary" size="sm">
            Already have an account?{' '}
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text size="sm" style={{ color: Colors.accent }} weight="semibold">
              Sign in
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bgBase },
  container: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    justifyContent: 'center',
  },
  logoArea: {
    alignItems: 'center',
    marginBottom: Spacing['2xl'],
    gap: Spacing.sm,
  },
  glowRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: Colors.accentMuted,
    top: -18,
  },
  brand: { color: Colors.textPrimary, letterSpacing: -0.5 },
  form: { gap: Spacing.base },
  row: { flexDirection: 'row', gap: Spacing.sm },
  halfField: { flex: 1 },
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
  passwordInput: { paddingRight: 48 },
  eyeBtn: {
    position: 'absolute',
    right: Spacing.sm,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    padding: 4,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.textTertiary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  termsText: {
    flex: 1,
    lineHeight: 18,
  },
  linkText: {
    color: Colors.textPrimary,
    textDecorationLine: 'underline',
  },
  submitBtn: { marginTop: Spacing.xs },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
})

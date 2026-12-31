import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Card } from '@/components/common/Card';
import { ConfigWarningBanner } from '@/components/common/ConfigWarningBanner';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { APP_BRANDING } from '@/constants/branding';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { loginWithEmail } from '@/services/auth';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { isValidEmail } from '@/utils/validation';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorText, setErrorText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!isValidEmail(email)) {
      setErrorText('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorText('Please enter your password.');
      return;
    }

    setErrorText('');
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
    } catch (error) {
      setErrorText(getFriendlyErrorMessage(error, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware contentStyle={styles.content}>
      <ConfigWarningBanner />

      <View style={styles.brandBlock}>
        <View style={styles.logoMark}>
          <Image
            source={APP_BRANDING.customLogoSource!}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.brandName}>{APP_BRANDING.name.toUpperCase()}</Text>
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>
          Sign in to access your workouts, diet plans, and membership.
        </Text>
      </View>

      <Card style={styles.formCard}>
        <AppInput
          label="Email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setErrorText('');
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          leftIcon="mail-outline"
        />

        <AppInput
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrorText('');
          }}
          placeholder="Enter your password"
          secureTextEntry
          autoComplete="password"
          leftIcon="lock-closed-outline"
        />

        <View style={styles.forgotRow}>
          <Link href="/(auth)/forgot-password" asChild>
            <Pressable hitSlop={8} accessibilityRole="link">
              <Text style={styles.forgotLink}>Forgot password?</Text>
            </Pressable>
          </Link>
        </View>

        {errorText ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={Colors.danger} />
            <Text style={styles.errorBannerText}>{errorText}</Text>
          </View>
        ) : null}

        <AppButton title="Sign In" onPress={handleLogin} loading={submitting} />
      </Card>

      <View style={styles.footerLinks}>
        <View style={styles.inlineLinkRow}>
          <Text style={styles.footerText}>New member?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable hitSlop={8} accessibilityRole="link">
              <Text style={styles.accentLink}>Create Account</Text>
            </Pressable>
          </Link>
        </View>

        <Link href="/(auth)/admin-login" asChild>
          <Pressable hitSlop={8} accessibilityRole="link">
            <Text style={styles.adminLink}>Trainer Admin Login</Text>
          </Pressable>
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  brandBlock: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logoMark: {
    width: 66,
    height: 66,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  logoImage: {
    width: 46,
    height: 46,
  },
  brandName: {
    ...Typography.overline,
    color: Colors.accent,
    letterSpacing: 2.2,
  },
  title: {
    ...Typography.hero,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  formCard: {
    gap: Spacing.md,
  },
  forgotRow: {
    alignItems: 'flex-end',
  },
  forgotLink: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.dangerMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
  },
  errorBannerText: {
    ...Typography.caption,
    color: Colors.danger,
    flex: 1,
  },
  footerLinks: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  inlineLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  accentLink: {
    ...Typography.bodyMedium,
    color: Colors.accent,
    fontWeight: '700',
  },
  adminLink: {
    ...Typography.caption,
    color: Colors.textMuted,
    textDecorationLine: 'underline',
  },
});

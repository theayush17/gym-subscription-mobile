import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Card } from '@/components/common/Card';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { AppConfig } from '@/constants/config';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { loginAdminWithEmail } from '@/services/auth';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { isValidEmail } from '@/utils/validation';

export default function AdminLoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorText, setErrorText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAdminLogin = async () => {
    if (!isValidEmail(email)) {
      setErrorText('Enter a valid trainer email.');
      return;
    }
    if (!password) {
      setErrorText('Enter your password.');
      return;
    }

    setErrorText('');
    setSubmitting(true);
    try {
      await loginAdminWithEmail(email, password);
      router.replace('/admin');
    } catch (error) {
      setErrorText(getFriendlyErrorMessage(error, 'Admin sign-in failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware contentStyle={styles.content}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back to member login"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Member Login</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Trainer Access</Text>
        <Text style={styles.title}>Admin Sign In</Text>
        <Text style={styles.subtitle}>
          Manage day-wise workouts, diet guidance, and member subscriptions.
        </Text>
      </View>

      <Card style={styles.infoBox}>
        <Text style={styles.infoText}>
          Configured trainer account: <Text style={styles.infoBold}>{AppConfig.trainerEmail}</Text>
        </Text>
      </Card>

      <Card style={styles.card}>
        <AppInput
          label="Trainer Email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setErrorText('');
          }}
          placeholder={AppConfig.trainerEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          leftIcon="shield-outline"
        />

        <AppInput
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrorText('');
          }}
          placeholder="Password"
          secureTextEntry
          autoComplete="password"
          leftIcon="lock-closed-outline"
        />

        {errorText ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={Colors.danger} />
            <Text style={styles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        <AppButton
          title="Sign In as Trainer"
          onPress={handleAdminLogin}
          loading={submitting}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: Spacing.lg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  backText: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
  },
  header: {
    gap: Spacing.xs,
  },
  overline: {
    ...Typography.overline,
    color: Colors.accent,
  },
  title: {
    ...Typography.hero,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  infoBox: {
    backgroundColor: Colors.surfaceMuted,
  },
  infoText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  infoBold: {
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  card: {
    gap: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.dangerMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.danger,
    flex: 1,
  },
});

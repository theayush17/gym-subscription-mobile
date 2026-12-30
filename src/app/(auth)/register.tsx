import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { ConfigWarningBanner } from '@/components/common/ConfigWarningBanner';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { registerMember } from '@/services/auth';
import { calculateBmi, getBmiCategory, getBmiCategoryLabel } from '@/utils/bmi';
import { getFriendlyErrorMessage } from '@/utils/errors';
import {
  isValidEmail,
  isValidPassword,
  isValidPhone,
  parsePositiveMetric,
} from '@/utils/validation';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [errorText, setErrorText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bmiPreview = useMemo(() => {
    const w = Number(weight);
    const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return null;
    }
    const bmi = calculateBmi(w, h);
    return { bmi, category: getBmiCategory(bmi) };
  }, [height, weight]);

  const handleRegister = async () => {
    if (name.trim().length < 2) {
      setErrorText('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorText('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(phoneNumber)) {
      setErrorText('Please enter a valid phone number (10-15 digits).');
      return;
    }
    if (!isValidPassword(password)) {
      setErrorText('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorText('Passwords do not match.');
      return;
    }

    const parsedWeight = parsePositiveMetric(weight, 20, 400);
    const parsedHeight = parsePositiveMetric(height, 50, 280);
    if (parsedWeight === null) {
      setErrorText('Enter a valid weight in kg (20 - 400).');
      return;
    }
    if (parsedHeight === null) {
      setErrorText('Enter a valid height in cm (50 - 280).');
      return;
    }

    setErrorText('');
    setSubmitting(true);
    try {
      await registerMember({
        name,
        email,
        phoneNumber,
        password,
        weight: parsedWeight,
        height: parsedHeight,
      });
    } catch (error) {
      setErrorText(getFriendlyErrorMessage(error, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware contentStyle={styles.content}>
      <ConfigWarningBanner />

      <View style={styles.header}>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>
          Enter your details and body metrics to personalize your training plan.
        </Text>
      </View>

      <Card style={styles.formCard}>
        <AppInput
          label="Full Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setErrorText('');
          }}
          placeholder="Ayush Sharma"
          autoCapitalize="words"
          autoComplete="name"
          leftIcon="person-outline"
        />
        <AppInput
          label="Email"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setErrorText('');
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          leftIcon="mail-outline"
        />
        <AppInput
          label="Phone Number"
          value={phoneNumber}
          onChangeText={(v) => {
            setPhoneNumber(v);
            setErrorText('');
          }}
          placeholder="+91 9876543210"
          keyboardType="phone-pad"
          autoComplete="tel"
          leftIcon="call-outline"
        />
        <AppInput
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setErrorText('');
          }}
          placeholder="Minimum 6 characters"
          secureTextEntry
          autoComplete="password"
          leftIcon="lock-closed-outline"
        />
        <AppInput
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={(v) => {
            setConfirmPassword(v);
            setErrorText('');
          }}
          placeholder="Re-enter password"
          secureTextEntry
          autoComplete="password"
          leftIcon="shield-checkmark-outline"
        />

        <View style={styles.metricsRow}>
          <View style={styles.metricCol}>
            <AppInput
              label="Weight (kg)"
              value={weight}
              onChangeText={(v) => {
                setWeight(v);
                setErrorText('');
              }}
              placeholder="70"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.metricCol}>
            <AppInput
              label="Height (cm)"
              value={height}
              onChangeText={(v) => {
                setHeight(v);
                setErrorText('');
              }}
              placeholder="175"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {bmiPreview ? (
          <View style={styles.bmiBox}>
            <Text style={styles.bmiLabel}>
              Calculated BMI: <Text style={styles.bmiNum}>{bmiPreview.bmi}</Text>
            </Text>
            <Badge
              label={getBmiCategoryLabel(bmiPreview.category)}
              tone={
                bmiPreview.category === 'normal'
                  ? 'success'
                  : bmiPreview.category === 'underweight'
                  ? 'info'
                  : 'warning'
              }
            />
          </View>
        ) : null}

        {errorText ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={Colors.danger} />
            <Text style={styles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        <AppButton
          title="Register & Continue"
          onPress={handleRegister}
          loading={submitting}
        />
      </Card>

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>Already registered?</Text>
        <Link href="/(auth)/login" asChild>
          <Pressable hitSlop={8} accessibilityRole="link">
            <Text style={styles.accentLink}>Sign In</Text>
          </Pressable>
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  title: {
    ...Typography.hero,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  formCard: {
    gap: Spacing.md,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  metricCol: {
    flex: 1,
  },
  bmiBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
  },
  bmiLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  bmiNum: {
    color: Colors.textPrimary,
    fontWeight: '700',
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
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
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
});

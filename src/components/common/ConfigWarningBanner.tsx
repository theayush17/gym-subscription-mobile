import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { isFirebaseConfigured, isLocalhostUrlOnDevice, isRazorpayConfigured } from '@/constants/config';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

export function ConfigWarningBanner() {
  const missingFirebase = !isFirebaseConfigured();
  const missingRazorpay = !isRazorpayConfigured();
  const localhostUrl = isLocalhostUrlOnDevice();

  if (!missingFirebase && !missingRazorpay && !localhostUrl) {
    return null;
  }

  const messages: string[] = [];
  if (missingFirebase) {
    messages.push('Firebase config missing (.env -> EXPO_PUBLIC_FIREBASE_*).');
  }
  if (missingRazorpay) {
    messages.push('Razorpay key missing (.env -> EXPO_PUBLIC_RAZORPAY_KEY_ID).');
  }
  if (localhostUrl) {
    messages.push('API URL uses localhost; Android devices require your LAN IP or deployed URL.');
  }

  return (
    <View style={styles.banner}>
      <Ionicons name="warning-outline" size={18} color={Colors.warning} />
      <View style={styles.textWrap}>
        <Text style={styles.title}>Environment Configuration Needed</Text>
        <Text style={styles.body}>{messages.join(' ')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.warningMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.caption,
    color: Colors.warning,
    fontWeight: '700',
  },
  body: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontSize: 12,
  },
});

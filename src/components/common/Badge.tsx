import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

type BadgeTone = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  return (
    <View style={[styles.pill, toneContainers[tone]]}>
      <Text style={[styles.label, toneTexts[tone]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderWidth: 1,
  },
  label: {
    ...Typography.overline,
    fontSize: 10,
  },
});

const toneContainers = StyleSheet.create({
  accent: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.accentBorder,
  },
  success: {
    backgroundColor: Colors.successMuted,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  warning: {
    backgroundColor: Colors.warningMuted,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  danger: {
    backgroundColor: Colors.dangerMuted,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  info: {
    backgroundColor: Colors.infoMuted,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  neutral: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.border,
  },
});

const toneTexts = StyleSheet.create({
  accent: { color: Colors.accent },
  success: { color: Colors.success },
  warning: { color: Colors.warning },
  danger: { color: Colors.danger },
  info: { color: Colors.info },
  neutral: { color: Colors.textSecondary },
});

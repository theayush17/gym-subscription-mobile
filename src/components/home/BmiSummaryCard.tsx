import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import type { UserProfile } from '@/types/models';
import { calculateBmi, getBmiCategory, getBmiCategoryLabel } from '@/utils/bmi';

type BmiSummaryCardProps = {
  profile: UserProfile | null;
  onPressEdit: () => void;
};

export function BmiSummaryCard({ profile, onPressEdit }: BmiSummaryCardProps) {
  const weight = profile?.weight || 0;
  const height = profile?.height || 0;
  const computedBmi = weight && height ? calculateBmi(weight, height) : profile?.bmi || 0;
  const category = computedBmi
    ? profile?.bmiCategory || getBmiCategory(computedBmi)
    : undefined;

  const badgeTone =
    category === 'normal'
      ? 'success'
      : category === 'underweight'
      ? 'info'
      : category === 'overweight'
      ? 'warning'
      : 'neutral';

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="body-outline" size={18} color={Colors.accent} />
          <Text style={styles.title}>Body Metrics & BMI</Text>
        </View>
        <Pressable
          onPress={onPressEdit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Edit body metrics"
        >
          <Text style={styles.editLink}>Update</Text>
        </Pressable>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Weight</Text>
          <Text style={styles.metricValue}>{weight ? `${weight} kg` : '—'}</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Height</Text>
          <Text style={styles.metricValue}>{height ? `${height} cm` : '—'}</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>BMI</Text>
          <Text style={styles.metricValue}>{computedBmi ? computedBmi.toFixed(1) : '—'}</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Personalized content category:</Text>
        <Badge label={getBmiCategoryLabel(category)} tone={badgeTone} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  editLink: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  metricTile: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    gap: 4,
  },
  metricLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontSize: 12,
  },
  metricValue: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { Colors, Spacing, Typography } from '@/constants/theme';
import type { Plan } from '@/types/models';

type PlanCardProps = {
  plan: Plan;
  isCurrent: boolean;
  isScheduled: boolean;
  ctaLabel: string;
  disabled: boolean;
  loading: boolean;
  onSelect: () => void;
};

export function PlanCard({
  plan,
  isCurrent,
  isScheduled,
  ctaLabel,
  disabled,
  loading,
  onSelect,
}: PlanCardProps) {
  const isProHighlight = plan.level === 2 && !isCurrent && !isScheduled;

  return (
    <Card highlighted={isCurrent || isScheduled || isProHighlight} style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.levelTag}>Plan {plan.label}</Text>
          <Text style={styles.name}>{plan.name}</Text>
        </View>
        {isCurrent ? (
          <Badge label="Current" tone="success" />
        ) : isScheduled ? (
          <Badge label="Scheduled" tone="warning" />
        ) : plan.level === 2 ? (
          <Badge label="Popular" tone="accent" />
        ) : null}
      </View>

      <View style={styles.priceRow}>
        <Text style={styles.price}>{plan.price}</Text>
        <Text style={styles.duration}>/ {plan.durationDays} days</Text>
      </View>

      <Text style={styles.description}>{plan.description}</Text>

      <View style={styles.benefits}>
        {plan.benefits.map((benefit) => (
          <View key={benefit} style={styles.benefitRow}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.accent} />
            <Text style={styles.benefitText}>{benefit}</Text>
          </View>
        ))}
      </View>

      <AppButton
        title={ctaLabel}
        onPress={onSelect}
        disabled={disabled}
        loading={loading}
        variant={isCurrent && disabled ? 'secondary' : 'primary'}
      />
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
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  titleBlock: {
    gap: 2,
  },
  levelTag: {
    ...Typography.overline,
    color: Colors.accent,
  },
  name: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  price: {
    ...Typography.hero,
    color: Colors.textPrimary,
  },
  duration: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  description: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  benefits: {
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  benefitText: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
    flex: 1,
  },
});

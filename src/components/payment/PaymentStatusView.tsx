import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Card } from '@/components/common/Card';
import { Colors, Spacing, Typography } from '@/constants/theme';

type PaymentStatusViewProps = {
  variant: 'success' | 'failure';
  title: string;
  message: string;
  planName?: string;
  paymentId?: string;
  orderId?: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

export function PaymentStatusView({
  variant,
  title,
  message,
  planName,
  paymentId,
  orderId,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: PaymentStatusViewProps) {
  const isSuccess = variant === 'success';

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: isSuccess ? Colors.successMuted : Colors.dangerMuted },
        ]}
      >
        <Ionicons
          name={isSuccess ? 'checkmark-circle' : 'close-circle'}
          size={44}
          color={isSuccess ? Colors.success : Colors.danger}
        />
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>

      {(planName || paymentId || orderId) ? (
        <Card style={styles.detailCard}>
          {planName ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Plan</Text>
              <Text style={styles.detailValue}>{planName}</Text>
            </View>
          ) : null}
          {paymentId ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment ID</Text>
              <Text style={[styles.detailValue, Typography.mono]} selectable>
                {paymentId}
              </Text>
            </View>
          ) : null}
          {orderId ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Order ID</Text>
              <Text style={[styles.detailValue, Typography.mono]} selectable>
                {orderId}
              </Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      <View style={styles.actions}>
        <AppButton title={primaryLabel} onPress={onPrimary} />
        {secondaryLabel && onSecondary ? (
          <AppButton
            title={secondaryLabel}
            onPress={onSecondary}
            variant="secondary"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.hero,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  detailCard: {
    gap: Spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  detailLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  detailValue: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  actions: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});

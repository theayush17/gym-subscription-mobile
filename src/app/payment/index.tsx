import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { ConfigWarningBanner } from '@/components/common/ConfigWarningBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { getPlanById } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { processPlanPayment } from '@/services/payment';
import { getFriendlyErrorMessage } from '@/utils/errors';

export default function PaymentCheckoutScreen() {
  const router = useRouter();
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  const { user, profile, refreshProfile } = useAuth();
  const [processing, setProcessing] = useState(false);
  const [autoPay, setAutoPay] = useState(true);

  const plan = getPlanById(planId);

  if (!plan) {
    return (
      <ScreenContainer contentStyle={styles.centered}>
        <EmptyState
          icon="alert-circle-outline"
          title="Invalid Plan Selected"
          message="Please go back to Plans and choose a valid membership tier."
          actionLabel="Back to Plans"
          onAction={() => router.replace('/(tabs)/plans')}
        />
      </ScreenContainer>
    );
  }

  const handlePayNow = async () => {
    if (!user?.uid) {
      router.replace('/(auth)/login');
      return;
    }
    if (processing) return;

    setProcessing(true);
    try {
      const result = await processPlanPayment({
        plan,
        userId: user.uid,
        autoPay,
        prefill: {
          name: profile?.name || '',
          email: profile?.email || user.email || '',
          contact: profile?.phoneNumber || '',
        },
      });

      if (result.status === 'success') {
        await refreshProfile();
        router.replace({
          pathname: '/payment/success',
          params: {
            planId: result.planId,
            paymentId: result.paymentId,
            orderId: result.orderId,
          },
        });
        return;
      }

      router.replace({
        pathname: '/payment/failure',
        params: {
          planId: plan.id,
          reason: result.reason,
          cancelled: result.status === 'cancelled' ? '1' : '0',
          orderId: result.status === 'failed' ? result.orderId || '' : '',
        },
      });
    } catch (error) {
      router.replace({
        pathname: '/payment/failure',
        params: {
          planId: plan.id,
          reason: getFriendlyErrorMessage(
            error,
            'Could not initiate Razorpay checkout.'
          ),
          cancelled: '0',
        },
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ConfigWarningBanner />

      <Pressable
        onPress={() => !processing && router.back()}
        hitSlop={10}
        disabled={processing}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Plans</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Checkout</Text>
        <Text style={styles.title}>Order Summary</Text>
        <Text style={styles.subtitle}>
          Review your membership details before opening Razorpay checkout.
        </Text>
      </View>

      <Card highlighted style={styles.summaryCard}>
        <View style={styles.planHeader}>
          <View>
            <Text style={styles.planName}>{plan.name}</Text>
            <Text style={styles.planDuration}>Monthly full access</Text>
          </View>
          <Badge label={`Plan ${plan.label}`} tone="accent" />
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Member</Text>
          <Text style={styles.rowValue}>{profile?.name || user?.email}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Email</Text>
          <Text style={styles.rowValue}>{profile?.email || user?.email}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Total Payable</Text>
          <Text style={styles.totalAmount}>{plan.price}</Text>
        </View>
      </Card>

      <Card style={styles.autopayCard}>
        <View style={styles.autopayRow}>
          <View style={styles.autopayText}>
            <Text style={styles.autopayTitle}>Enable AutoPay (Monthly Renewal)</Text>
            <Text style={styles.autopaySub}>
              Automatically renew via UPI AutoPay / Card every month. Cancel anytime.
            </Text>
          </View>
          <Switch
            value={autoPay}
            onValueChange={setAutoPay}
            disabled={processing}
            trackColor={{ false: Colors.surfaceElevated, true: Colors.accentBorder }}
            thumbColor={autoPay ? Colors.accent : Colors.textMuted}
          />
        </View>
      </Card>

      <View style={styles.securityNote}>
        <Ionicons name="shield-checkmark-outline" size={18} color={Colors.success} />
        <Text style={styles.securityText}>
          Orders are created and cryptographically verified on the Gym Trainer server before activating your subscription.
        </Text>
      </View>

      <View style={styles.actions}>
        <AppButton
          title={
            autoPay
              ? `Subscribe with AutoPay (${plan.price}/month)`
              : `Pay ${plan.price} Once with Razorpay`
          }
          onPress={() => void handlePayNow()}
          loading={processing}
        />
        <AppButton
          title="Cancel"
          onPress={() => router.back()}
          variant="secondary"
          disabled={processing}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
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
  summaryCard: {
    gap: Spacing.md,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planName: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  planDuration: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  rowValue: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  totalAmount: {
    ...Typography.h1,
    color: Colors.accent,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.successMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  securityText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    flex: 1,
  },
  actions: {
    gap: Spacing.sm,
    marginTop: 'auto',
  },
  autopayCard: {
    padding: Spacing.md,
  },
  autopayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  autopayText: {
    flex: 1,
    gap: 2,
  },
  autopayTitle: {
    ...Typography.h3,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  autopaySub: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
  },
});

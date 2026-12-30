import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { getPlanById, getPlanLabelFromLevel } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import type { SubscriptionState, UserSubscription } from '@/types/models';
import {
  canRenewSubscription,
  getCurrentSubscriptionDay,
  getEffectiveSubscription,
  getExpiryCountdown,
  getSubscriptionExpiryDate,
  getSubscriptionStartDate,
  hasPendingRenewal,
  SUBSCRIPTION_DURATION_DAYS,
} from '@/utils/subscription';

type MembershipCardProps = {
  subscription?: UserSubscription;
  subscriptionState: SubscriptionState;
  onPressPlans: () => void;
  onCancelAutopay?: () => void;
  cancellingAutopay?: boolean;
};

export function MembershipCard({
  subscription,
  subscriptionState,
  onPressPlans,
  onCancelAutopay,
  cancellingAutopay,
}: MembershipCardProps) {
  const effective = getEffectiveSubscription(subscription);
  const activePlan = getPlanById(effective?.planId);
  const currentDay = getCurrentSubscriptionDay(subscription);
  const daysLeft = getExpiryCountdown(subscription);
  const startDate = getSubscriptionStartDate(subscription);
  const expiryDate = getSubscriptionExpiryDate(subscription);
  const renewalQueued = hasPendingRenewal(subscription);
  const canRenew = canRenewSubscription(subscription);
  const isActive = subscriptionState === 'active';

  const progressPct = isActive
    ? Math.min(100, Math.max(4, Math.round((currentDay / SUBSCRIPTION_DURATION_DAYS) * 100)))
    : 0;

  return (
    <Card highlighted={isActive} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.planTitleWrap}>
          <Text style={styles.overline}>Membership</Text>
          <Text style={styles.planName}>
            {activePlan?.name || (subscriptionState === 'expired' ? 'Plan Expired' : 'No Active Plan')}
          </Text>
        </View>
        <Badge
          label={
            isActive
              ? subscription?.autoPay
                ? `${daysLeft}d • AutoPay`
                : `${daysLeft}d left`
              : subscriptionState === 'expired'
              ? 'Expired'
              : 'Inactive'
          }
          tone={isActive ? 'accent' : subscriptionState === 'expired' ? 'warning' : 'neutral'}
        />
      </View>

      {isActive ? (
        <>
          <View style={styles.progressSection}>
            <View style={styles.progressLabels}>
              <Text style={styles.progressText}>
                Day {currentDay} of {SUBSCRIPTION_DURATION_DAYS}
              </Text>
              <Text style={styles.metaText}>
                Level {effective?.planLevel ?? activePlan?.level ?? 1}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
            </View>
          </View>

          <View style={styles.datesRow}>
            <View style={styles.dateItem}>
              <Text style={styles.dateLabel}>Started</Text>
              <Text style={styles.dateValue}>
                {startDate ? startDate.toLocaleDateString() : '—'}
              </Text>
            </View>
            <View style={styles.dateItem}>
              <Text style={styles.dateLabel}>Expires</Text>
              <Text style={styles.dateValue}>
                {expiryDate ? expiryDate.toLocaleDateString() : '—'}
              </Text>
            </View>
          </View>
        </>
      ) : (
        <Text style={styles.inactiveMessage}>
          {subscriptionState === 'expired'
            ? 'Your previous membership has expired. Renew a plan to unlock your daily workouts and diet guidance.'
            : 'Choose a Basic, Pro, or Premium plan to start your 30-day guided fitness journey.'}
        </Text>
      )}

      {renewalQueued &&
      (subscription?.renewalPlanLevel || 0) < (effective?.planLevel || 0) ? (
        <View style={styles.noticeBox}>
          <Ionicons name="time-outline" size={16} color={Colors.warning} />
          <Text style={styles.noticeText}>
            Downgrade to {getPlanLabelFromLevel(subscription?.renewalPlanLevel)} scheduled for next cycle.
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          title={
            !isActive
              ? subscriptionState === 'expired'
                ? 'Renew Membership'
                : 'Explore Plans'
              : canRenew
              ? 'Renew Plan Now'
              : 'Manage or Upgrade Plan'
          }
          onPress={onPressPlans}
          variant={isActive && !canRenew ? 'secondary' : 'primary'}
        />
        {isActive && subscription?.autoPay && subscription?.razorpaySubscriptionId && onCancelAutopay ? (
          <AppButton
            title="Cancel AutoPay"
            onPress={onCancelAutopay}
            variant="danger"
            loading={cancellingAutopay}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  planTitleWrap: {
    flex: 1,
    gap: 4,
  },
  overline: {
    ...Typography.overline,
    color: Colors.textSecondary,
  },
  planName: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  progressSection: {
    gap: Spacing.xs + 2,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  metaText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  progressTrack: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: Colors.accent,
  },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  dateItem: {
    gap: 2,
  },
  dateLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontSize: 12,
  },
  dateValue: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
  },
  inactiveMessage: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningMuted,
    padding: Spacing.sm + 2,
    borderRadius: Radius.sm,
  },
  noticeText: {
    ...Typography.caption,
    color: Colors.warning,
    flex: 1,
  },
  actions: {
    marginTop: Spacing.xs,
    gap: Spacing.sm,
  },
});

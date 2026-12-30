import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ConfigWarningBanner } from '@/components/common/ConfigWarningBanner';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { PlanCard } from '@/components/membership/PlanCard';
import { getPlanLabelFromLevel, PLANS } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { scheduleDowngradeSubscription } from '@/services/firestore';
import type { Plan } from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import {
  canRenewSubscription,
  getEffectiveSubscription,
  hasPendingRenewal,
} from '@/utils/subscription';

export default function PlansScreen() {
  const router = useRouter();
  const { user, profile, subscriptionState, refreshProfile } = useAuth();
  const [loadingPlanId, setLoadingPlanId] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  const activeSubscription = getEffectiveSubscription(profile?.subscription);
  const currentPlanId = activeSubscription?.planId || '';
  const currentPlanLevel = Number(activeSubscription?.planLevel || 0);
  const renewalQueued = hasPendingRenewal(profile?.subscription);
  const canRenew = canRenewSubscription(profile?.subscription);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const handleScheduleDowngrade = (plan: Plan) => {
    if (!user?.uid) return;
    Alert.alert(
      'Schedule Downgrade?',
      `Your active plan stays active until expiry, and ${plan.name} (${plan.price}/30d) will take effect for your next cycle.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setLoadingPlanId(plan.id);
            try {
              await scheduleDowngradeSubscription(
                user.uid,
                profile?.subscription,
                plan.id,
                plan.level
              );
              await refreshProfile();
              Alert.alert(
                'Downgrade Scheduled',
                `${plan.name} is scheduled for your next billing cycle.`
              );
            } catch (error) {
              Alert.alert(
                'Update Failed',
                getFriendlyErrorMessage(error, 'Could not schedule downgrade.')
              );
            } finally {
              setLoadingPlanId('');
            }
          },
        },
      ]
    );
  };

  const handleSelectPlan = (plan: Plan) => {
    if (!user?.uid) {
      Alert.alert('Sign In Required', 'Please sign in to choose a plan.');
      router.replace('/(auth)/login');
      return;
    }

    const isLegitDowngrade =
      subscriptionState === 'active' &&
      currentPlanLevel > 0 &&
      plan.level < currentPlanLevel &&
      !canRenew;

    if (isLegitDowngrade) {
      handleScheduleDowngrade(plan);
      return;
    }

    router.push({
      pathname: '/payment',
      params: { planId: plan.id },
    });
  };

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <ConfigWarningBanner />

      <View style={styles.header}>
        <Text style={styles.overline}>Memberships</Text>
        <Text style={styles.title}>Choose Your Plan</Text>
        <Text style={styles.subtitle}>
          Every plan unlocks 30 days of structured workouts, diet guidance, and trainer tips. Upgrades apply immediately.
        </Text>
      </View>

      {subscriptionState === 'expired' ? (
        <View style={styles.warningBox}>
          <Ionicons name="time-outline" size={18} color={Colors.warning} />
          <Text style={styles.warningText}>
            Your plan has expired. Renew below to restore full workout and diet access.
          </Text>
        </View>
      ) : null}

      {renewalQueued ? (
        <View style={styles.infoBox}>
          <Ionicons name="calendar-outline" size={18} color={Colors.success} />
          <Text style={styles.infoText}>
            {profile?.subscription?.renewalPlanLevel &&
            profile.subscription.renewalPlanLevel < (activeSubscription?.planLevel || 0)
              ? `A downgrade to ${getPlanLabelFromLevel(profile.subscription.renewalPlanLevel)} is scheduled for next cycle.`
              : 'A renewal is already scheduled for your next cycle.'}
          </Text>
        </View>
      ) : null}

      <View style={styles.cards}>
        {PLANS.map((plan) => {
          const isCurrent =
            subscriptionState === 'active' && currentPlanId === plan.id;
          const isScheduled =
            renewalQueued && profile?.subscription?.renewalPlanId === plan.id;

          let ctaLabel = 'Subscribe Now';
          let disabled = loadingPlanId !== '' || isScheduled;

          if (isScheduled) {
            ctaLabel = 'Scheduled';
            disabled = true;
          } else if (isCurrent) {
            if (canRenew) {
              ctaLabel = 'Renew Plan';
              disabled = false;
            } else {
              ctaLabel = 'Current Plan';
              disabled = true;
            }
          } else if (subscriptionState === 'active' && currentPlanLevel > 0) {
            if (plan.level > currentPlanLevel) {
              ctaLabel = 'Upgrade Now';
            } else if (plan.level < currentPlanLevel) {
              ctaLabel = 'Downgrade (Next Cycle)';
            } else if (canRenew) {
              ctaLabel = 'Switch & Renew';
            }
          }

          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              isCurrent={isCurrent}
              isScheduled={isScheduled}
              ctaLabel={ctaLabel}
              disabled={disabled}
              loading={loadingPlanId === plan.id}
              onSelect={() => handleSelectPlan(plan)}
            />
          );
        })}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  warningText: {
    ...Typography.caption,
    color: Colors.warning,
    flex: 1,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successMuted,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  infoText: {
    ...Typography.caption,
    color: Colors.success,
    flex: 1,
  },
  cards: {
    gap: Spacing.md,
  },
});

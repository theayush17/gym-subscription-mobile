import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { getPlanById, getPlanLabelFromLevel, getPlanLevelFromPlanId } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { sendAdminReminders } from '@/services/api';
import { fetchAllUsersAdmin } from '@/services/firestore';
import type { UserProfile } from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { getDaysSinceActive } from '@/utils/fitness';
import { getSubscriptionState } from '@/utils/subscription';

export default function AdminUsersScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [errorText, setErrorText] = useState('');

  const loadUsers = useCallback(async () => {
    setErrorText('');
    try {
      const nextUsers = await fetchAllUsersAdmin();
      setUsers(nextUsers);
    } catch (error) {
      setErrorText(getFriendlyErrorMessage(error, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const nextUsers = await fetchAllUsersAdmin();
        if (cancelled) return;
        setUsers(nextUsers);
        setErrorText('');
      } catch (error) {
        if (cancelled) return;
        setErrorText(getFriendlyErrorMessage(error, 'Failed to load users.'));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const subscribedUsers = useMemo(
    () => users.filter((u) => getSubscriptionState(u.subscription) === 'active'),
    [users]
  );

  const nonSubscribedUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          getSubscriptionState(u.subscription) !== 'active' && u.role !== 'admin'
      ),
    [users]
  );

  const atRiskSubscribers = useMemo(
    () =>
      subscribedUsers.filter((u) => {
        const days = getDaysSinceActive(u.lastActiveDate);
        return days !== null && days >= 3;
      }),
    [subscribedUsers]
  );

  const handleSendReminders = async () => {
    if (nonSubscribedUsers.length === 0) return;

    setSendingReminders(true);
    try {
      const res = await sendAdminReminders({
        users: nonSubscribedUsers.map((u) => ({
          name: u.name || 'Member',
          email: u.email || '',
        })),
      });
      Alert.alert('Reminders Processed', res.message);
    } catch (error) {
      Alert.alert(
        'Reminder Error',
        getFriendlyErrorMessage(error, 'Failed to send reminder emails.')
      );
    } finally {
      setSendingReminders(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadUsers();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingOverlay label="Loading members..." />;
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back to admin overview"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Admin Overview</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Member Directory</Text>
        <Text style={styles.title}>Users & Subscriptions</Text>
      </View>

      <AppButton
        title={`Send Reminders (${nonSubscribedUsers.length} Inactive)`}
        onPress={() => void handleSendReminders()}
        loading={sendingReminders}
        disabled={nonSubscribedUsers.length === 0}
      />

      {atRiskSubscribers.length > 0 ? (
        <View style={styles.churnBanner}>
          <Ionicons name="alert-circle" size={18} color={Colors.warning} />
          <Text style={styles.churnText}>
            Churn Alert: {atRiskSubscribers.length} active subscriber
            {atRiskSubscribers.length > 1 ? 's' : ''} inactive for 3+ days.
          </Text>
        </View>
      ) : null}

      {errorText ? (
        <EmptyState
          icon="people-outline"
          title="Could Not Load Users"
          message={errorText}
          actionLabel="Retry"
          onAction={() => void loadUsers()}
        />
      ) : (
        <>
          <UserGroupSection
            title={`Active Subscribers (${subscribedUsers.length})`}
            users={subscribedUsers}
            subscribed
          />
          <UserGroupSection
            title={`Non-Subscribed Users (${nonSubscribedUsers.length})`}
            users={nonSubscribedUsers}
            subscribed={false}
          />
        </>
      )}
    </ScreenContainer>
  );
}

function UserGroupSection({
  title,
  users,
  subscribed,
}: {
  title: string;
  users: UserProfile[];
  subscribed: boolean;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      {users.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>No users in this group.</Text>
        </Card>
      ) : (
        users.map((u) => {
          const planLevel =
            u.subscription?.planLevel ||
            getPlanLevelFromPlanId(u.subscription?.planId);
          const plan = getPlanById(u.subscription?.planId);
          const inactiveDays = getDaysSinceActive(u.lastActiveDate);
          const isChurnRisk =
            subscribed && inactiveDays !== null && inactiveDays >= 3;
          const topPrs = Object.values(u.personalRecords || {})
            .sort((a, b) => b.estimated1RM - a.estimated1RM)
            .slice(0, 3);
          const latestCheckIn = u.weeklyCheckIns?.[0];

          return (
            <Card key={u.uid || u.email} style={styles.userCard}>
              <View style={styles.userTop}>
                <Avatar
                  name={u.name}
                  email={u.email}
                  photoUrl={u.photoUrl}
                  size={40}
                  variant="accent"
                />
                <View style={styles.userIdentity}>
                  <Text style={styles.userName}>{u.name || 'Unnamed Member'}</Text>
                  <Text style={styles.userEmail}>{u.email || '—'}</Text>
                </View>
                <View style={styles.badgeCol}>
                  <Badge
                    label={subscribed ? 'Active' : 'Inactive'}
                    tone={subscribed ? 'success' : 'warning'}
                  />
                  {isChurnRisk ? (
                    <Badge label={`${inactiveDays}d inactive`} tone="danger" />
                  ) : null}
                </View>
              </View>
              <View style={styles.userMetrics}>
                <Text style={styles.metricLine}>
                  BMI: {u.bmi || '—'} ({u.bmiCategory || '—'}) • {u.weight || '—'}kg / {u.height || '—'}cm • 🔥 {u.streak || 0}d streak
                </Text>
                <Text style={styles.metricLine}>
                  Plan: {plan?.name || getPlanLabelFromLevel(planLevel)} • Expiry:{' '}
                  {u.subscription?.expiry
                    ? new Date(u.subscription.expiry).toLocaleDateString()
                    : 'Not subscribed'}
                </Text>
                {topPrs.length > 0 ? (
                  <Text style={styles.prLine}>
                    Top PRs:{' '}
                    {topPrs
                      .map((p) => `${p.exerciseName} (${p.maxWeight}kg×${p.maxReps})`)
                      .join(' • ')}
                  </Text>
                ) : null}
                {latestCheckIn ? (
                  <Text style={styles.checkInLine}>
                    Check-in ({latestCheckIn.date}): Energy {latestCheckIn.energy}/5 • Sleep {latestCheckIn.sleepHours}h • Diet {latestCheckIn.dietAdherence}%
                    {latestCheckIn.notes ? ` — "${latestCheckIn.notes}"` : ''}
                  </Text>
                ) : null}
              </View>
            </Card>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
  group: {
    gap: Spacing.sm,
  },
  groupTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  userCard: {
    gap: Spacing.sm,
  },
  userTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  userIdentity: {
    flex: 1,
    gap: 2,
  },
  userName: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  userEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  userMetrics: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.sm,
    gap: 2,
  },
  metricLine: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  churnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  churnText: {
    ...Typography.caption,
    color: Colors.warning,
    fontWeight: '700',
    flex: 1,
  },
  badgeCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  prLine: {
    ...Typography.caption,
    color: Colors.accent,
    marginTop: 2,
  },
  checkInLine: {
    ...Typography.caption,
    color: Colors.info,
    marginTop: 2,
  },
});

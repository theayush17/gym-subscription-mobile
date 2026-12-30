import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { fetchAllUsersAdmin, fetchVisibleContent } from '@/services/firestore';
import type { ContentItem, UserProfile } from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import {
  getContentTypeLabel,
  getPlanLevelLabel,
  getSubscriptionState,
} from '@/utils/subscription';

export default function AdminOverviewScreen() {
  const router = useRouter();
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState('');

  const loadData = useCallback(async () => {
    setErrorText('');
    try {
      const [nextContent, nextUsers] = await Promise.all([
        fetchVisibleContent(),
        fetchAllUsersAdmin(),
      ]);
      setContentItems(nextContent);
      setUsers(nextUsers);
    } catch (error) {
      setErrorText(
        getFriendlyErrorMessage(error, 'Failed to load admin overview.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const [nextContent, nextUsers] = await Promise.all([
          fetchVisibleContent(),
          fetchAllUsersAdmin(),
        ]);
        if (cancelled) return;
        setContentItems(nextContent);
        setUsers(nextUsers);
        setErrorText('');
      } catch (error) {
        if (cancelled) return;
        setErrorText(
          getFriendlyErrorMessage(error, 'Failed to load admin overview.')
        );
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

  const subscribedCount = useMemo(
    () =>
      users.filter((u) => getSubscriptionState(u.subscription) === 'active')
        .length,
    [users]
  );

  const nonSubscribedCount = useMemo(
    () =>
      users.filter(
        (u) =>
          getSubscriptionState(u.subscription) !== 'active' && u.role !== 'admin'
      ).length,
    [users]
  );

  const latestContent = useMemo(() => contentItems.slice(0, 5), [contentItems]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingOverlay label="Loading admin console..." />;
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back to profile"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Profile</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Trainer Console</Text>
        <Text style={styles.title}>Admin Overview</Text>
      </View>

      {errorText ? (
        <EmptyState
          icon="shield-outline"
          title="Admin Load Failed"
          message={errorText}
          actionLabel="Retry"
          onAction={() => void loadData()}
        />
      ) : (
        <>
          <View style={styles.statsRow}>
            <Card style={styles.statCard}>
              <Text style={styles.statLabel}>Content</Text>
              <Text style={styles.statVal}>{contentItems.length}</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statLabel}>Active</Text>
              <Text style={[styles.statVal, { color: Colors.success }]}>
                {subscribedCount}
              </Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statLabel}>Inactive</Text>
              <Text style={[styles.statVal, { color: Colors.warning }]}>
                {nonSubscribedCount}
              </Text>
            </Card>
          </View>

          <Card style={styles.actionsCard}>
            <Text style={styles.sectionTitle}>Quick Management</Text>
            <AppButton
              title="Manage Workouts, Diets & Tips"
              onPress={() => router.push('/admin/content')}
            />
            <AppButton
              title="View Users & Send Reminders"
              onPress={() => router.push('/admin/users')}
              variant="secondary"
            />
          </Card>

          <View style={styles.latestHeader}>
            <Text style={styles.sectionTitle}>Latest Published Content</Text>
          </View>

          {latestContent.length === 0 ? (
            <EmptyState
              icon="document-text-outline"
              title="No Content Yet"
              message="Publish day-wise workouts, diet plans, and fitness tips for your members."
              actionLabel="Add Content"
              onAction={() => router.push('/admin/content')}
            />
          ) : (
            <View style={styles.list}>
              {latestContent.map((item) => (
                <Card key={item.id} style={styles.contentCard}>
                  <View style={styles.contentTop}>
                    <Text style={styles.contentTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Badge
                      label={getPlanLevelLabel(item.planLevel)}
                      tone="accent"
                    />
                  </View>
                  <Text style={styles.contentMeta}>
                    {getContentTypeLabel(item.type)} • Day {item.dayNumber}
                  </Text>
                  <Text style={styles.contentDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                </Card>
              ))}
            </View>
          )}
        </>
      )}
    </ScreenContainer>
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
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.md,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  statVal: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  actionsCard: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  latestHeader: {
    marginTop: Spacing.xs,
  },
  list: {
    gap: Spacing.sm,
  },
  contentCard: {
    gap: 4,
  },
  contentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  contentTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    flex: 1,
  },
  contentMeta: {
    ...Typography.caption,
    color: Colors.accent,
  },
  contentDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
});

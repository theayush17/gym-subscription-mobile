import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Card } from '@/components/common/Card';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { saveNotificationPrefs } from '@/services/firestore';
import type { NotificationPrefs } from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { DEFAULT_NOTIFICATION_PREFS } from '@/utils/fitness';

const TIME_SLOTS = ['06:30', '07:00', '18:00', '19:30'];

export default function SettingsScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(
    profile?.notificationPrefs || DEFAULT_NOTIFICATION_PREFS
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      await saveNotificationPrefs(user.uid, prefs);
      void refreshProfile(true);
      Alert.alert('Saved', 'Notification & reminder preferences updated.');
    } catch (error) {
      Alert.alert(
        'Save Failed',
        getFriendlyErrorMessage(error, 'Could not save preferences.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Preferences</Text>
        <Text style={styles.title}>Notifications & Settings</Text>
      </View>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Push & Reminder Alerts</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.rowTitle}>Daily Workout Reminder</Text>
            <Text style={styles.rowSub}>
              Get a gentle nudge for your daily training routine
            </Text>
          </View>
          <Switch
            value={prefs.workoutReminder}
            onValueChange={(workoutReminder) =>
              setPrefs((p) => ({ ...p, workoutReminder }))
            }
            trackColor={{ false: Colors.surfaceElevated, true: Colors.accentBorder }}
            thumbColor={prefs.workoutReminder ? Colors.accent : Colors.textMuted}
          />
        </View>

        {prefs.workoutReminder ? (
          <View style={styles.timeSection}>
            <Text style={styles.timeLabel}>Preferred Workout Time</Text>
            <View style={styles.timeRow}>
              {TIME_SLOTS.map((slot) => {
                const active = prefs.workoutTime === slot;
                return (
                  <Pressable
                    key={slot}
                    onPress={() => setPrefs((p) => ({ ...p, workoutTime: slot }))}
                    style={[styles.timeChip, active && styles.timeChipActive]}
                  >
                    <Text
                      style={[styles.timeText, active && styles.timeTextActive]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.rowTitle}>Meal & Hydration Nudges</Text>
            <Text style={styles.rowSub}>
              Reminders to hit water glasses & log diet meals
            </Text>
          </View>
          <Switch
            value={prefs.mealHydrationReminder}
            onValueChange={(mealHydrationReminder) =>
              setPrefs((p) => ({ ...p, mealHydrationReminder }))
            }
            trackColor={{ false: Colors.surfaceElevated, true: Colors.accentBorder }}
            thumbColor={
              prefs.mealHydrationReminder ? Colors.accent : Colors.textMuted
            }
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.rowTitle}>Membership Expiry Alerts</Text>
            <Text style={styles.rowSub}>
              Notify before your 30-day gym plan expires
            </Text>
          </View>
          <Switch
            value={prefs.expiryAlert}
            onValueChange={(expiryAlert) =>
              setPrefs((p) => ({ ...p, expiryAlert }))
            }
            trackColor={{ false: Colors.surfaceElevated, true: Colors.accentBorder }}
            thumbColor={prefs.expiryAlert ? Colors.accent : Colors.textMuted}
          />
        </View>

        <AppButton
          title="Save Notification Preferences"
          onPress={() => void handleSave()}
          loading={saving}
        />
      </Card>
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
  card: {
    gap: Spacing.md,
  },
  cardTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...Typography.h3,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  rowSub: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  timeSection: {
    gap: Spacing.xs,
  },
  timeLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  timeRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  timeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  timeChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  timeText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  timeTextActive: {
    color: Colors.accentTextOn,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { ConfigWarningBanner } from '@/components/common/ConfigWarningBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { ContentSection } from '@/components/home/ContentSection';
import { HomeSideDrawer } from '@/components/home/HomeSideDrawer';
import { getPlanLevelFromPlanId } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { cancelRazorpayAutopay } from '@/services/api';
import {
  fetchVisibleContent,
  saveDailyLogPatch,
  saveWorkoutSessionLog,
  toggleContentCompletion,
  updateNutritionPreferences,
} from '@/services/firestore';
import type {
  ContentItem,
  DailyLog,
  DietPreference,
  FitnessGoal,
  WorkoutExerciseLog,
} from '@/types/models';
import { getBmiCategory } from '@/utils/bmi';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { computeMacroTargets, getTodayDailyLog } from '@/utils/fitness';
import { computeSleepHoursFromTimes, startDevicePedometer, type StepSensorStatus } from '@/utils/sensors';
import {
  getCurrentSubscriptionDay,
  getEffectiveSubscription,
  getPublishedDays,
  isContentVisible,
} from '@/utils/subscription';

type SectionFilter = 'all' | 'workout' | 'diet' | 'tip';

const SECTION_TABS: { key: SectionFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'workout', label: 'Workouts' },
  { key: 'diet', label: 'Diet' },
  { key: 'tip', label: 'Tips' },
];

function getInitials(name?: string, email?: string | null): string {
  const source = (name || email || 'M').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, profile, loading, subscriptionState, refreshProfile } = useAuth();
  const [allContent, setAllContent] = useState<ContentItem[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cancellingAutopay, setCancellingAutopay] = useState(false);
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [selectedDayOverride, setSelectedDayOverride] = useState<number | null>(
    null
  );

  // Accurate Steps & Sleep tracking
  const [sensorStatus, setSensorStatus] = useState<StepSensorStatus>('unavailable');
  const [liveSteps, setLiveSteps] = useState<number | null>(null);
  const [habitModal, setHabitModal] = useState<'steps' | 'sleep' | null>(null);
  const [stepsInput, setStepsInput] = useState('');
  const [bedtimeInput, setBedtimeInput] = useState('23:00');
  const [wakeInput, setWakeInput] = useState('06:30');
  const [savingHabit, setSavingHabit] = useState(false);

  const effectiveSub = getEffectiveSubscription(profile?.subscription);
  const userPlanLevel =
    effectiveSub?.planLevel || getPlanLevelFromPlanId(effectiveSub?.planId);
  const derivedBmiCategory =
    profile?.bmiCategory ||
    (profile?.bmi ? getBmiCategory(profile.bmi) : undefined);
  const computedDay = getCurrentSubscriptionDay(profile?.subscription);
  const currentDay = computedDay || (subscriptionState === 'active' ? 1 : 0);

  const fetchAndStoreDashboardContent = useCallback(async () => {
    if (subscriptionState !== 'active' || !userPlanLevel || !derivedBmiCategory) {
      setAllContent([]);
      setContentError('');
      return;
    }

    setContentLoading(true);
    setContentError('');
    try {
      const items = await fetchVisibleContent();
      const eligible = items.filter(
        (item) =>
          isContentVisible(item.createdAt) &&
          item.planLevel <= userPlanLevel &&
          (!item.bmiCategory || item.bmiCategory === derivedBmiCategory)
      );
      setAllContent(eligible);
    } catch (error) {
      setContentError(
        getFriendlyErrorMessage(error, 'Failed to load daily fitness content.')
      );
    } finally {
      setContentLoading(false);
    }
  }, [derivedBmiCategory, subscriptionState, userPlanLevel]);

  useEffect(() => {
    if (loading || !user) return;
    if (subscriptionState !== 'active' || !userPlanLevel || !derivedBmiCategory) {
      return;
    }

    let cancelled = false;
    const run = async () => {
      try {
        const items = await fetchVisibleContent();
        if (cancelled) return;
        const eligible = items.filter(
          (item) =>
            isContentVisible(item.createdAt) &&
            item.planLevel <= userPlanLevel &&
            (!item.bmiCategory || item.bmiCategory === derivedBmiCategory)
        );
        setAllContent(eligible);
        setContentError('');
      } catch (error) {
        if (cancelled) return;
        setContentError(
          getFriendlyErrorMessage(error, 'Failed to load daily fitness content.')
        );
      } finally {
        if (!cancelled) {
          setContentLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [derivedBmiCategory, loading, subscriptionState, user, userPlanLevel]);

  const todayLog = useMemo(() => getTodayDailyLog(profile), [profile]);
  const liveStepsRef = useRef(todayLog.stepsCount || 0);
  useEffect(() => {
    liveStepsRef.current = todayLog.stepsCount || 0;
  }, [todayLog.stepsCount]);

  // Connect to mobile device Pedometer when available
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    let cleanupSensor = () => {};

    void startDevicePedometer({
      onTodayTotal: (steps) => {
        if (!active) return;
        liveStepsRef.current = steps;
        setLiveSteps(steps);
      },
      onStepDelta: (delta) => {
        if (!active) return;
        liveStepsRef.current += delta;
        setLiveSteps(liveStepsRef.current);
      },
    }).then((res) => {
      if (!active) {
        res.cleanup();
        return;
      }
      setSensorStatus(res.status);
      cleanupSensor = res.cleanup;
    });

    return () => {
      active = false;
      cleanupSensor();
    };
  }, [user?.uid]);

  const publishedDays = useMemo(() => getPublishedDays(allContent), [allContent]);

  const selectedDay = useMemo(() => {
    if (!currentDay || publishedDays.length === 0) return null;
    if (
      selectedDayOverride !== null &&
      selectedDayOverride <= currentDay &&
      publishedDays.includes(selectedDayOverride)
    ) {
      return selectedDayOverride;
    }
    if (publishedDays.includes(currentDay)) {
      return currentDay;
    }
    const latestUnlocked = [...publishedDays]
      .reverse()
      .find((d) => d <= currentDay);
    return latestUnlocked ?? null;
  }, [currentDay, publishedDays, selectedDayOverride]);

  const dayItems = useMemo(
    () =>
      selectedDay ? allContent.filter((item) => item.dayNumber === selectedDay) : [],
    [allContent, selectedDay]
  );

  const workouts = useMemo(
    () => dayItems.filter((i) => i.type === 'workout'),
    [dayItems]
  );
  const diets = useMemo(
    () => dayItems.filter((i) => i.type === 'diet'),
    [dayItems]
  );
  const tips = useMemo(
    () => dayItems.filter((i) => i.type === 'tip'),
    [dayItems]
  );

  const macroTargets = useMemo(
    () =>
      computeMacroTargets({
        weight: profile?.weight,
        height: profile?.height,
        bmiCategory: derivedBmiCategory,
        goal: profile?.fitnessGoal,
      }),
    [derivedBmiCategory, profile?.fitnessGoal, profile?.height, profile?.weight]
  );

  const nextFocusLabel = useMemo(() => {
    const pendingWorkout = workouts.find(
      (w) => !todayLog.completedContentIds.includes(w.id)
    );
    const pendingDiet = diets.find(
      (d) => !todayLog.completedContentIds.includes(d.id)
    );
    if (pendingWorkout) {
      return `Up next: ${pendingWorkout.title.replace(/^Day \d+ [^:]+:\s*/i, '')} • ${macroTargets.calories} kcal`;
    }
    if (pendingDiet) {
      return `Workout done ✓ • Focus: ${macroTargets.protein}g protein & meal plan`;
    }
    if (dayItems.length > 0) {
      return 'All daily goals completed today! 🔥';
    }
    return `Daily target: ${macroTargets.calories} kcal • ${macroTargets.protein}g protein`;
  }, [
    dayItems.length,
    diets,
    macroTargets.calories,
    macroTargets.protein,
    todayLog.completedContentIds,
    workouts,
  ]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (liveSteps !== null && liveSteps > todayLog.stepsCount && user?.uid) {
        await saveDailyLogPatch(user.uid, profile, { stepsCount: liveSteps });
      }
      await refreshProfile();
      await fetchAndStoreDashboardContent();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectDay = (day: number) => {
    if (day > currentDay) {
      Alert.alert(
        'Locked Day',
        `Day ${day} is an advance post and will unlock automatically on Day ${day} of your membership.`
      );
      return;
    }
    setSelectedDayOverride(day);
  };

  const handleUpdateDailyLog = async (patch: Partial<DailyLog>) => {
    if (!user?.uid) return;
    await saveDailyLogPatch(user.uid, profile, patch);
    await refreshProfile();
  };

  const handleToggleComplete = async (item: ContentItem) => {
    if (!user?.uid) return;
    await toggleContentCompletion(user.uid, profile, item.id);
    await refreshProfile();
  };

  const handleSaveWorkoutLog = async (
    item: ContentItem,
    exercises: WorkoutExerciseLog[]
  ) => {
    if (!user?.uid) {
      return {
        totalVolume: 0,
        newPrExercises: [],
        skippedMachineExercises: [],
      };
    }
    const res = await saveWorkoutSessionLog(user.uid, profile, {
      contentId: item.id,
      title: item.title,
      dayNumber: item.dayNumber,
      exercises,
    });
    await refreshProfile();
    return res;
  };

  const handleUpdateNutritionPrefs = async (patch: {
    fitnessGoal?: FitnessGoal;
    dietPreference?: DietPreference;
  }) => {
    if (!user?.uid) return;
    await updateNutritionPreferences(user.uid, patch);
    await refreshProfile();
  };

  const handleCancelAutopay = () => {
    const subId = profile?.subscription?.razorpaySubscriptionId;
    if (!user?.uid || !subId) return;
    Alert.alert(
      'Cancel AutoPay?',
      'Your automatic 30-day renewal will be stopped. Your current membership stays active until its expiry date.',
      [
        { text: 'Keep AutoPay', style: 'cancel' },
        {
          text: 'Cancel AutoPay',
          style: 'destructive',
          onPress: async () => {
            setCancellingAutopay(true);
            try {
              const res = await cancelRazorpayAutopay({
                userId: user.uid,
                subscriptionId: subId,
              });
              if (!res.success) {
                throw new Error(res.error || 'Failed to cancel AutoPay.');
              }
              await refreshProfile();
              Alert.alert('AutoPay Cancelled', 'Auto-renewal has been disabled.');
            } catch (error) {
              Alert.alert(
                'Error',
                getFriendlyErrorMessage(error, 'Could not cancel AutoPay.')
              );
            } finally {
              setCancellingAutopay(false);
            }
          },
        },
      ]
    );
  };

  const openStepsModal = () => {
    const current = liveSteps ?? todayLog.stepsCount ?? 0;
    setStepsInput(current > 0 ? String(current) : '');
    setHabitModal('steps');
  };

  const openSleepModal = () => {
    setHabitModal('sleep');
  };

  const handleSaveSteps = async () => {
    const parsed = Number(stepsInput);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000) {
      Alert.alert('Invalid Steps', 'Enter a valid step count between 0 and 100,000.');
      return;
    }
    setSavingHabit(true);
    try {
      setLiveSteps(parsed);
      await handleUpdateDailyLog({ stepsCount: Math.round(parsed) });
      setHabitModal(null);
    } finally {
      setSavingHabit(false);
    }
  };

  const handleSaveSleep = async () => {
    const computedHours = computeSleepHoursFromTimes(bedtimeInput, wakeInput);
    if (computedHours <= 0) {
      Alert.alert('Invalid Times', 'Use HH:MM 24-hour format (e.g. 23:00 and 06:30).');
      return;
    }
    setSavingHabit(true);
    try {
      await handleUpdateDailyLog({ sleepHours: computedHours });
      setHabitModal(null);
    } finally {
      setSavingHabit(false);
    }
  };

  const handleNavigateFromDrawer = (
    route: '/(tabs)/plans' | '/(tabs)/profile' | '/progress' | '/leaderboard' | '/settings'
  ) => {
    setDrawerOpen(false);
    router.push(route);
  };

  if (loading && !profile) {
    return <LoadingOverlay label="Loading your fitness dashboard..." />;
  }

  const displayName = profile?.name || user?.email?.split('@')[0] || 'Member';
  const initials = getInitials(profile?.name, user?.email);
  const streakCount = profile?.streak || 0;
  const displayedSteps = liveSteps ?? todayLog.stepsCount ?? 0;
  const calculatedSleepPreview = computeSleepHoursFromTimes(bedtimeInput, wakeInput);

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <ConfigWarningBanner />

      <View style={styles.headerRow}>
        <Pressable
          onPress={() => setDrawerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open membership, progress, and leaderboard menu"
          style={({ pressed }) => [
            styles.menuButton,
            pressed && styles.menuButtonPressed,
          ]}
        >
          <Ionicons name="menu-outline" size={22} color={Colors.textPrimary} />
        </Pressable>

        <View style={styles.greetingWrap}>
          <Text style={styles.welcomeLabel}>Welcome back</Text>
          <Text style={styles.userName} numberOfLines={1}>
            {displayName}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <View style={styles.streakPill}>
            <Text style={styles.streakText}>🔥 {streakCount}d</Text>
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </Pressable>
        </View>
      </View>

      <HomeSideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        displayName={displayName}
        email={profile?.email || user?.email}
        initials={initials}
        profile={profile}
        subscriptionState={subscriptionState}
        onPressPlans={() => handleNavigateFromDrawer('/(tabs)/plans')}
        onPressEditMetrics={() => handleNavigateFromDrawer('/(tabs)/profile')}
        onPressProgress={() => handleNavigateFromDrawer('/progress')}
        onPressLeaderboard={() => handleNavigateFromDrawer('/leaderboard')}
        onPressSettings={() => handleNavigateFromDrawer('/settings')}
        onCancelAutopay={handleCancelAutopay}
        cancellingAutopay={cancellingAutopay}
      />

      {subscriptionState !== 'active' ? (
        <EmptyState
          icon="lock-closed-outline"
          title="Unlock Daily Workouts & Diet"
          message="Activate a Basic, Pro, or Premium plan to access day-wise workouts, diet guidance, and trainer tips tailored to your BMI."
          actionLabel="View Membership Plans"
          onAction={() => router.push('/(tabs)/plans')}
        />
      ) : (
        <View style={styles.contentBlock}>
          {/* Compact Accurate Daily Habit Strip */}
          <View style={styles.habitStrip}>
            <View style={styles.habitItem}>
              <Text style={styles.habitLabel}>💧</Text>
              <View style={styles.waterControls}>
                <Pressable
                  onPress={() =>
                    void handleUpdateDailyLog({
                      waterGlasses: Math.max(0, todayLog.waterGlasses - 1),
                    })
                  }
                  style={styles.stepMiniBtn}
                >
                  <Text style={styles.stepMiniText}>−</Text>
                </Pressable>
                <Text style={styles.habitVal}>{todayLog.waterGlasses}/8</Text>
                <Pressable
                  onPress={() =>
                    void handleUpdateDailyLog({
                      waterGlasses: Math.min(16, todayLog.waterGlasses + 1),
                    })
                  }
                  style={styles.stepMiniBtn}
                >
                  <Text style={styles.stepMiniText}>+</Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={openStepsModal}
              style={[
                styles.habitChip,
                displayedSteps > 0 && styles.habitChipActive,
              ]}
            >
              <Text
                style={[
                  styles.habitChipText,
                  displayedSteps > 0 && styles.habitChipTextActive,
                ]}
                numberOfLines={1}
              >
                👟{' '}
                {displayedSteps > 0
                  ? `${displayedSteps.toLocaleString()}`
                  : sensorStatus === 'unavailable'
                  ? 'Log Steps'
                  : '0 steps'}
              </Text>
            </Pressable>

            <Pressable
              onPress={openSleepModal}
              style={[
                styles.habitChip,
                todayLog.sleepHours > 0 && styles.habitChipActive,
              ]}
            >
              <Text
                style={[
                  styles.habitChipText,
                  todayLog.sleepHours > 0 && styles.habitChipTextActive,
                ]}
                numberOfLines={1}
              >
                🌙 {todayLog.sleepHours > 0 ? `${todayLog.sleepHours}h` : 'Log Sleep'}
              </Text>
            </Pressable>
          </View>

          {/* Daily Focus Strip */}
          <View style={styles.focusBanner}>
            <Ionicons name="flash" size={15} color={Colors.accent} />
            <Text style={styles.focusText} numberOfLines={1}>
              {nextFocusLabel}
            </Text>
          </View>

          {/* Section Chooser */}
          <View style={styles.sectionTabs}>
            {SECTION_TABS.map((tab) => {
              const active = sectionFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setSectionFilter(tab.key)}
                  style={[styles.sectionTab, active && styles.sectionTabActive]}
                >
                  <Text
                    style={[
                      styles.sectionTabText,
                      active && styles.sectionTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.dayHeader}>
            <Text style={styles.sectionTitle}>Daily Program</Text>
            <Text style={styles.dayHint}>
              {selectedDay ? `Day ${selectedDay}` : `Day ${currentDay} of 30`}
            </Text>
          </View>

          {publishedDays.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayChips}
            >
              {publishedDays.map((day) => {
                const isSelected = selectedDay === day;
                const isLocked = day > currentDay;
                return (
                  <Pressable
                    key={day}
                    onPress={() => handleSelectDay(day)}
                    accessibilityRole="button"
                    accessibilityLabel={`Day ${day}${isLocked ? ' locked' : ''}`}
                    style={[
                      styles.dayChip,
                      isSelected && styles.dayChipSelected,
                      isLocked && styles.dayChipLocked,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayChipText,
                        isSelected && styles.dayChipTextSelected,
                        isLocked && styles.dayChipTextLocked,
                      ]}
                    >
                      {isLocked ? `Day ${day} 🔒` : `Day ${day}`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {contentLoading ? (
            <EmptyState
              icon="sync-outline"
              title="Loading Today's Content"
              message="Fetching workouts, diet plans, and fitness tips..."
            />
          ) : contentError ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Could Not Load Content"
              message={contentError}
              actionLabel="Retry"
              onAction={() => void fetchAndStoreDashboardContent()}
            />
          ) : (
            <>
              {sectionFilter === 'all' || sectionFilter === 'workout' ? (
                <ContentSection
                  title="Workouts"
                  type="workout"
                  items={workouts}
                  selectedDay={selectedDay}
                  profile={profile}
                  todayLog={todayLog}
                  onToggleComplete={handleToggleComplete}
                  onSaveWorkoutLog={handleSaveWorkoutLog}
                  onUpdateDailyLog={handleUpdateDailyLog}
                  onUpdateNutritionPrefs={handleUpdateNutritionPrefs}
                />
              ) : null}

              {sectionFilter === 'all' || sectionFilter === 'diet' ? (
                <ContentSection
                  title="Diet Plans"
                  type="diet"
                  items={diets}
                  selectedDay={selectedDay}
                  profile={profile}
                  todayLog={todayLog}
                  onToggleComplete={handleToggleComplete}
                  onSaveWorkoutLog={handleSaveWorkoutLog}
                  onUpdateDailyLog={handleUpdateDailyLog}
                  onUpdateNutritionPrefs={handleUpdateNutritionPrefs}
                />
              ) : null}

              {sectionFilter === 'all' || sectionFilter === 'tip' ? (
                <ContentSection
                  title="Fitness Tips"
                  type="tip"
                  items={tips}
                  selectedDay={selectedDay}
                  profile={profile}
                  todayLog={todayLog}
                  onToggleComplete={handleToggleComplete}
                  onSaveWorkoutLog={handleSaveWorkoutLog}
                  onUpdateDailyLog={handleUpdateDailyLog}
                  onUpdateNutritionPrefs={handleUpdateNutritionPrefs}
                />
              ) : null}
            </>
          )}
        </View>
      )}

      {/* Accurate Steps / Sleep Modal */}
      <Modal
        visible={Boolean(habitModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setHabitModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {habitModal === 'steps' ? (
              <>
                <Text style={styles.modalTitle}>Today&apos;s Steps</Text>
                <Text style={styles.modalDesc}>
                  {sensorStatus === 'ios_synced'
                    ? 'Synced with your phone motion sensor. Adjust if needed:'
                    : sensorStatus === 'live'
                    ? 'Live pedometer active while app is open. Enter your full-day total from your phone health app if needed:'
                    : 'Enter your exact step count from your phone health app / smartwatch:'}
                </Text>
                <TextInput
                  value={stepsInput}
                  onChangeText={(t) => setStepsInput(t.replace(/\D/g, ''))}
                  placeholder="e.g. 6450"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="number-pad"
                  style={styles.modalInput}
                />
                <View style={styles.modalActions}>
                  <AppButton
                    title="Save Steps"
                    onPress={() => void handleSaveSteps()}
                    loading={savingHabit}
                  />
                  <AppButton
                    title="Cancel"
                    onPress={() => setHabitModal(null)}
                    variant="secondary"
                  />
                </View>
              </>
            ) : habitModal === 'sleep' ? (
              <>
                <Text style={styles.modalTitle}>Sleep Cycle Logger</Text>
                <Text style={styles.modalDesc}>
                  Enter your bedtime and wake-up time (24h format) to calculate exact sleep duration:
                </Text>
                <View style={styles.sleepRow}>
                  <View style={styles.sleepCol}>
                    <Text style={styles.sleepLbl}>Bedtime</Text>
                    <TextInput
                      value={bedtimeInput}
                      onChangeText={setBedtimeInput}
                      placeholder="23:00"
                      placeholderTextColor={Colors.textMuted}
                      style={styles.modalInput}
                    />
                  </View>
                  <View style={styles.sleepCol}>
                    <Text style={styles.sleepLbl}>Wake-up</Text>
                    <TextInput
                      value={wakeInput}
                      onChangeText={setWakeInput}
                      placeholder="06:30"
                      placeholderTextColor={Colors.textMuted}
                      style={styles.modalInput}
                    />
                  </View>
                </View>
                <Text style={styles.sleepPreview}>
                  Calculated Sleep: {calculatedSleepPreview} hrs
                </Text>
                <View style={styles.modalActions}>
                  <AppButton
                    title={`Save ${calculatedSleepPreview}h Sleep`}
                    onPress={() => void handleSaveSleep()}
                    loading={savingHabit}
                  />
                  <AppButton
                    title="Cancel"
                    onPress={() => setHabitModal(null)}
                    variant="secondary"
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonPressed: {
    opacity: 0.8,
    borderColor: Colors.accentBorder,
  },
  greetingWrap: {
    flex: 1,
    gap: 1,
  },
  welcomeLabel: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  userName: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  streakPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.warningMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  streakText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.warning,
    fontWeight: '800',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '800',
  },
  contentBlock: {
    gap: Spacing.md,
  },
  habitStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
  },
  habitItem: {
    flex: 1.05,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  habitLabel: {
    ...Typography.caption,
    fontSize: 13,
  },
  waterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepMiniBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMiniText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  habitVal: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  habitChip: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
  },
  habitChipActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.accentBorder,
  },
  habitChipText: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  habitChipTextActive: {
    color: Colors.accent,
    fontWeight: '700',
  },
  focusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 1,
  },
  focusText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  sectionTabs: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    gap: 4,
  },
  sectionTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  sectionTabActive: {
    backgroundColor: Colors.accent,
  },
  sectionTabText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  sectionTabTextActive: {
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  dayHint: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '600',
  },
  dayChips: {
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  dayChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dayChipSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  dayChipLocked: {
    opacity: 0.55,
  },
  dayChipText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  dayChipTextSelected: {
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  dayChipTextLocked: {
    color: Colors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  modalDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  modalInput: {
    minHeight: 46,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    color: Colors.textPrimary,
    ...Typography.body,
  },
  sleepRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  sleepCol: {
    flex: 1,
    gap: 4,
  },
  sleepLbl: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  sleepPreview: {
    ...Typography.h3,
    color: Colors.accent,
    textAlign: 'center',
  },
  modalActions: {
    gap: Spacing.sm,
  },
});

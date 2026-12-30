import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
  saveNotificationPrefs,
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
import {
  computeMacroTargets,
  computeNextStreak,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_WATER_TIMES,
  evaluateWorkoutAndPrs,
  getLocalDateKey,
  getTodayDailyLog,
} from '@/utils/fitness';
import { syncWaterReminderNotifications } from '@/utils/restTimerNotifications';
import {
  computeSleepHoursFromTimes,
  requestStepSensorPermission,
  startDevicePedometer,
  type StepSensorStatus,
} from '@/utils/sensors';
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
  const { user, profile, loading, subscriptionState, refreshProfile, patchProfileLocal } =
    useAuth();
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
  const [sensorRestartKey, setSensorRestartKey] = useState(0);
  const [liveSteps, setLiveSteps] = useState<number | null>(null);
  const [habitModal, setHabitModal] = useState<'water' | 'steps' | 'sleep' | null>(null);
  const [showManualStepEdit, setShowManualStepEdit] = useState(false);
  const [stepsInput, setStepsInput] = useState('');
  const [bedtimeInput, setBedtimeInput] = useState('23:00');
  const [wakeInput, setWakeInput] = useState('06:30');
  const [waterReminderEnabled, setWaterReminderEnabled] = useState(true);
  const [waterTimes, setWaterTimes] = useState<string[]>(DEFAULT_WATER_TIMES);
  const [newWaterTime, setNewWaterTime] = useState('09:30');

  const effectiveSub = getEffectiveSubscription(profile?.subscription);
  const userPlanLevel =
    effectiveSub?.planLevel || getPlanLevelFromPlanId(effectiveSub?.planId);
  const derivedBmiCategory =
    profile?.bmiCategory ||
    (profile?.bmi ? getBmiCategory(profile.bmi) : undefined);
  const computedDay = getCurrentSubscriptionDay(profile?.subscription);
  const currentDay = computedDay || (subscriptionState === 'active' ? 1 : 0);

  const fetchAndStoreDashboardContent = useCallback(
    async (forceRefresh = false) => {
      if (subscriptionState !== 'active' || !userPlanLevel || !derivedBmiCategory) {
        setAllContent([]);
        setContentError('');
        return;
      }

      setContentLoading(true);
      setContentError('');
      try {
        const items = await fetchVisibleContent(forceRefresh);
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
    },
    [derivedBmiCategory, subscriptionState, userPlanLevel]
  );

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
  const lastSavedStepsRef = useRef(todayLog.stepsCount || 0);
  const profileRef = useRef(profile);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    if ((todayLog.stepsCount || 0) > liveStepsRef.current) {
      liveStepsRef.current = todayLog.stepsCount || 0;
    }
    lastSavedStepsRef.current = todayLog.stepsCount || 0;
  }, [todayLog.stepsCount]);

  // Connect to mobile device Pedometer and auto-persist live steps
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    let cleanupSensor = () => {};

    const persistIfChanged = async () => {
      if (liveStepsRef.current > lastSavedStepsRef.current && user?.uid) {
        lastSavedStepsRef.current = liveStepsRef.current;
        try {
          await saveDailyLogPatch(user.uid, profileRef.current, {
            stepsCount: liveStepsRef.current,
          });
        } catch {
          // Ignore background sync error
        }
      }
    };

    void startDevicePedometer({
      onTodayTotal: (steps) => {
        if (!active) return;
        const nextTotal = Math.max(steps, liveStepsRef.current);
        liveStepsRef.current = nextTotal;
        setLiveSteps(nextTotal);
      },
      onStepDelta: (delta) => {
        if (!active) return;
        liveStepsRef.current += delta;
        setLiveSteps(liveStepsRef.current);
        if (liveStepsRef.current - lastSavedStepsRef.current >= 15) {
          void persistIfChanged();
        }
      },
    }).then((res) => {
      if (!active) {
        res.cleanup();
        return;
      }
      setSensorStatus(res.status);
      cleanupSensor = res.cleanup;
    });

    const syncInterval = setInterval(() => {
      void persistIfChanged();
    }, 20000);

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        void persistIfChanged();
      }
    });

    return () => {
      active = false;
      clearInterval(syncInterval);
      appSub.remove();
      cleanupSensor();
      void persistIfChanged();
    };
  }, [sensorRestartKey, user?.uid]);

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
      await Promise.all([refreshProfile(true), fetchAndStoreDashboardContent(true)]);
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

  const handleUpdateDailyLog = useCallback(
    async (patch: Partial<DailyLog>) => {
      if (!user?.uid) return;
      const snapshotProfile = profileRef.current;
      const todayKey = getLocalDateKey();

      patchProfileLocal((prev) => {
        if (!prev) return prev;
        const curDayLog = getTodayDailyLog(prev, todayKey);
        const nextDayLog: DailyLog = {
          ...curDayLog,
          ...patch,
          date: todayKey,
          updatedAt: new Date().toISOString(),
        };
        const hasActivity =
          nextDayLog.waterGlasses > 0 ||
          nextDayLog.stepsCount > 0 ||
          nextDayLog.sleepHours > 0 ||
          nextDayLog.completedContentIds.length > 0 ||
          nextDayLog.eatenMeals.length > 0;
        const nextStreak = hasActivity
          ? computeNextStreak(prev.streak, prev.lastActiveDate, todayKey)
          : prev.streak || 0;

        return {
          ...prev,
          streak: nextStreak,
          lastActiveDate: hasActivity ? todayKey : prev.lastActiveDate,
          dailyLogs: {
            ...(prev.dailyLogs || {}),
            [todayKey]: nextDayLog,
          },
        };
      });

      void saveDailyLogPatch(user.uid, snapshotProfile, patch).catch(() => {
        void refreshProfile(true);
      });
    },
    [patchProfileLocal, refreshProfile, user]
  );

  const handleToggleComplete = useCallback(
    async (item: ContentItem) => {
      if (!user?.uid) return;
      const snapshotProfile = profileRef.current;
      const todayKey = getLocalDateKey();

      patchProfileLocal((prev) => {
        if (!prev) return prev;
        const curDayLog = getTodayDailyLog(prev, todayKey);
        const alreadyDone = curDayLog.completedContentIds.includes(item.id);
        const completedContentIds = alreadyDone
          ? curDayLog.completedContentIds.filter((id) => id !== item.id)
          : [...curDayLog.completedContentIds, item.id];
        const nextStreak =
          !alreadyDone || completedContentIds.length > 0
            ? computeNextStreak(prev.streak, prev.lastActiveDate, todayKey)
            : prev.streak || 0;

        return {
          ...prev,
          streak: !alreadyDone ? nextStreak : prev.streak,
          lastActiveDate: !alreadyDone ? todayKey : prev.lastActiveDate,
          dailyLogs: {
            ...(prev.dailyLogs || {}),
            [todayKey]: {
              ...curDayLog,
              completedContentIds,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });

      void toggleContentCompletion(user.uid, snapshotProfile, item.id).catch(() => {
        void refreshProfile(true);
      });
    },
    [patchProfileLocal, refreshProfile, user]
  );

  const handleSaveWorkoutLog = useCallback(
    async (item: ContentItem, exercises: WorkoutExerciseLog[]) => {
      if (!user?.uid) {
        return {
          totalVolume: 0,
          newPrExercises: [],
          skippedMachineExercises: [],
        };
      }
      const snapshotProfile = profileRef.current;
      const res = await saveWorkoutSessionLog(user.uid, snapshotProfile, {
        contentId: item.id,
        title: item.title,
        dayNumber: item.dayNumber,
        exercises,
      });

      const todayKey = getLocalDateKey();
      const nowIso = new Date().toISOString();
      const { totalVolume, updatedPrs } = evaluateWorkoutAndPrs({
        exercises,
        existingPrs: snapshotProfile?.personalRecords,
        nowIso,
      });

      patchProfileLocal((prev) => {
        if (!prev) return prev;
        const curDayLog = getTodayDailyLog(prev, todayKey);
        const completedContentIds = curDayLog.completedContentIds.includes(item.id)
          ? curDayLog.completedContentIds
          : [...curDayLog.completedContentIds, item.id];
        const nextStreak = computeNextStreak(prev.streak, prev.lastActiveDate, todayKey);

        return {
          ...prev,
          workoutLogs: [
            {
              id: `wlog_${Date.now()}`,
              contentId: item.id,
              title: item.title,
              dayNumber: item.dayNumber,
              date: todayKey,
              exercises,
              totalVolume,
              loggedAt: nowIso,
            },
            ...(prev.workoutLogs || []),
          ].slice(0, 50),
          personalRecords: updatedPrs,
          streak: nextStreak,
          lastActiveDate: todayKey,
          dailyLogs: {
            ...(prev.dailyLogs || {}),
            [todayKey]: {
              ...curDayLog,
              completedContentIds,
              updatedAt: nowIso,
            },
          },
        };
      });

      return res;
    },
    [patchProfileLocal, user]
  );

  const handleUpdateNutritionPrefs = useCallback(
    async (patch: { fitnessGoal?: FitnessGoal; dietPreference?: DietPreference }) => {
      if (!user?.uid) return;
      patchProfileLocal((prev) => (prev ? { ...prev, ...patch } : prev));
      void updateNutritionPreferences(user.uid, patch).catch(() => {
        void refreshProfile(true);
      });
    },
    [patchProfileLocal, refreshProfile, user]
  );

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

  const openWaterModal = () => {
    const prefs = profile?.notificationPrefs || DEFAULT_NOTIFICATION_PREFS;
    setWaterReminderEnabled(prefs.mealHydrationReminder);
    setWaterTimes(
      prefs.waterReminderTimes && prefs.waterReminderTimes.length > 0
        ? prefs.waterReminderTimes
        : DEFAULT_WATER_TIMES
    );
    setHabitModal('water');
  };

  const handleAdjustWater = async (delta: number) => {
    const nextCount = Math.min(16, Math.max(0, todayLog.waterGlasses + delta));
    const currentTimes = [...(todayLog.waterIntakeTimes || [])];
    if (delta > 0) {
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      currentTimes.push(stamp);
    } else if (delta < 0 && currentTimes.length > 0) {
      currentTimes.pop();
    }
    await handleUpdateDailyLog({
      waterGlasses: nextCount,
      waterIntakeTimes: currentTimes.slice(-16),
    });
  };

  const handleAddWaterReminderTime = () => {
    const trimmed = newWaterTime.trim();
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
      Alert.alert('Invalid Time', 'Enter time in 24h HH:MM format (e.g. 09:30 or 16:00).');
      return;
    }
    const [h, m] = trimmed.split(':');
    const normalized = `${h.padStart(2, '0')}:${m}`;
    if (!waterTimes.includes(normalized)) {
      setWaterTimes((prev) => [...prev, normalized].sort());
    }
    setNewWaterTime('');
  };

  const handleSaveWaterSchedule = async () => {
    if (!user?.uid) return;
    const basePrefs = profile?.notificationPrefs || DEFAULT_NOTIFICATION_PREFS;
    const nextPrefs = {
      ...basePrefs,
      mealHydrationReminder: waterReminderEnabled,
      waterReminderTimes: waterTimes,
    };

    patchProfileLocal((prev) =>
      prev ? { ...prev, notificationPrefs: nextPrefs } : prev
    );
    setHabitModal(null);

    void saveNotificationPrefs(user.uid, nextPrefs).catch(() => {
      void refreshProfile(true);
    });
    void syncWaterReminderNotifications(waterReminderEnabled, waterTimes);

    Alert.alert(
      'Hydration Schedule Saved',
      waterReminderEnabled
        ? `Water reminders scheduled for ${waterTimes.join(', ')}.`
        : 'Water reminders paused.'
    );
  };

  const openStepsModal = () => {
    const current = liveSteps ?? todayLog.stepsCount ?? 0;
    setStepsInput(current > 0 ? String(current) : '');
    setShowManualStepEdit(false);
    setHabitModal('steps');
  };

  const handleEnableStepSensor = async () => {
    const granted = await requestStepSensorPermission();
    if (granted) {
      setSensorRestartKey((k) => k + 1);
    } else {
      Alert.alert(
        'Permission Required',
        'Enable Physical Activity permission in your phone Settings for Gym Trainer to monitor steps automatically.'
      );
    }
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
    setLiveSteps(parsed);
    setHabitModal(null);
    void handleUpdateDailyLog({ stepsCount: Math.round(parsed) });
  };

  const handleSaveSleep = async () => {
    const computedHours = computeSleepHoursFromTimes(bedtimeInput, wakeInput);
    if (computedHours <= 0) {
      Alert.alert('Invalid Times', 'Use HH:MM 24-hour format (e.g. 23:00 and 06:30).');
      return;
    }
    setHabitModal(null);
    void handleUpdateDailyLog({ sleepHours: computedHours });
  };

  const handleCloseDrawer = useCallback(() => setDrawerOpen(false), []);
  const handleGoPlans = useCallback(() => {
    setDrawerOpen(false);
    router.push('/(tabs)/plans');
  }, [router]);
  const handleGoProfile = useCallback(() => {
    setDrawerOpen(false);
    router.push('/(tabs)/profile');
  }, [router]);
  const handleGoProgress = useCallback(() => {
    setDrawerOpen(false);
    router.push('/progress');
  }, [router]);
  const handleGoLeaderboard = useCallback(() => {
    setDrawerOpen(false);
    router.push('/leaderboard');
  }, [router]);
  const handleGoSettings = useCallback(() => {
    setDrawerOpen(false);
    router.push('/settings');
  }, [router]);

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
        onClose={handleCloseDrawer}
        displayName={displayName}
        email={profile?.email || user?.email}
        initials={initials}
        profile={profile}
        subscriptionState={subscriptionState}
        onPressPlans={handleGoPlans}
        onPressEditMetrics={handleGoProfile}
        onPressProgress={handleGoProgress}
        onPressLeaderboard={handleGoLeaderboard}
        onPressSettings={handleGoSettings}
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
            <Pressable
              onPress={openWaterModal}
              style={[
                styles.habitChip,
                todayLog.waterGlasses > 0 && styles.habitChipActive,
              ]}
            >
              <Text
                style={[
                  styles.habitChipText,
                  todayLog.waterGlasses > 0 && styles.habitChipTextActive,
                ]}
                numberOfLines={1}
              >
                💧 {todayLog.waterGlasses}/{todayLog.waterGoal || 8} Water
              </Text>
            </Pressable>

            <Pressable
              onPress={openStepsModal}
              style={[
                styles.habitChip,
                (displayedSteps > 0 ||
                  sensorStatus === 'live' ||
                  sensorStatus === 'ios_synced') &&
                  styles.habitChipActive,
              ]}
            >
              <Text
                style={[
                  styles.habitChipText,
                  (displayedSteps > 0 ||
                    sensorStatus === 'live' ||
                    sensorStatus === 'ios_synced') &&
                    styles.habitChipTextActive,
                ]}
                numberOfLines={1}
              >
                {sensorStatus === 'live' || sensorStatus === 'ios_synced'
                  ? `👟 ${displayedSteps.toLocaleString()} • Auto`
                  : displayedSteps > 0
                  ? `👟 ${displayedSteps.toLocaleString()}`
                  : '👟 Auto Steps'}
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
            {habitModal === 'water' ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.waterModalScroll}
              >
                <View style={styles.stepModalHeader}>
                  <Text style={styles.modalTitle}>Water Intake & Schedule</Text>
                  <View
                    style={[
                      styles.sensorPill,
                      waterReminderEnabled && styles.sensorPillLive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sensorPillText,
                        waterReminderEnabled && styles.sensorPillTextLive,
                      ]}
                    >
                      {waterReminderEnabled ? `${waterTimes.length} Alerts` : 'Alerts Off'}
                    </Text>
                  </View>
                </View>

                <View style={styles.stepHeroBox}>
                  <Text style={styles.stepHeroCount}>
                    {todayLog.waterGlasses} / {todayLog.waterGoal || 8}
                  </Text>
                  <Text style={styles.stepHeroSub}>
                    glasses today • ~{((todayLog.waterGlasses * 250) / 1000).toFixed(2)} L /{' '}
                    {(((todayLog.waterGoal || 8) * 250) / 1000).toFixed(2)} L
                  </Text>
                  <View style={styles.stepGoalTrack}>
                    <View
                      style={[
                        styles.stepGoalFill,
                        {
                          width: `${Math.min(
                            100,
                            Math.round(
                              (todayLog.waterGlasses / (todayLog.waterGoal || 8)) * 100
                            )
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.waterBtnRow}>
                    <Pressable
                      onPress={() => void handleAdjustWater(-1)}
                      style={styles.waterActionBtn}
                    >
                      <Text style={styles.waterActionText}>− 1</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleAdjustWater(1)}
                      style={[styles.waterActionBtn, styles.waterActionBtnPrimary]}
                    >
                      <Text style={styles.waterActionPrimaryText}>+ 1 Glass</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleAdjustWater(2)}
                      style={styles.waterActionBtn}
                    >
                      <Text style={styles.waterActionText}>+ 2</Text>
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.waterSectionLbl}>Daily Goal (Glasses)</Text>
                <View style={styles.waterGoalRow}>
                  {[6, 8, 10, 12].map((g) => {
                    const active = (todayLog.waterGoal || 8) === g;
                    return (
                      <Pressable
                        key={g}
                        onPress={() => void handleUpdateDailyLog({ waterGoal: g })}
                        style={[
                          styles.waterGoalChip,
                          active && styles.waterGoalChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.waterGoalChipText,
                            active && styles.waterGoalChipTextActive,
                          ]}
                        >
                          {g}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {(todayLog.waterIntakeTimes || []).length > 0 ? (
                  <View style={styles.waterTimesLogBox}>
                    <Text style={styles.waterSectionLbl}>Logged Today</Text>
                    <View style={styles.waterChipWrap}>
                      {(todayLog.waterIntakeTimes || []).map((t, idx) => (
                        <View key={`${t}_${idx}`} style={styles.loggedTimeChip}>
                          <Text style={styles.loggedTimeText}>💧 {t}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                <View style={styles.waterReminderTop}>
                  <Text style={styles.waterSectionLbl}>Reminder Times</Text>
                  <Switch
                    value={waterReminderEnabled}
                    onValueChange={setWaterReminderEnabled}
                    trackColor={{ false: Colors.surfaceElevated, true: Colors.accentBorder }}
                    thumbColor={waterReminderEnabled ? Colors.accent : Colors.textMuted}
                  />
                </View>

                <View style={styles.waterChipWrap}>
                  {waterTimes.map((t) => (
                    <Pressable
                      key={t}
                      onPress={() =>
                        setWaterTimes((prev) => prev.filter((item) => item !== t))
                      }
                      style={styles.remTimeChip}
                    >
                      <Text style={styles.remTimeText}>{t} ×</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.addTimeRow}>
                  <TextInput
                    value={newWaterTime}
                    onChangeText={setNewWaterTime}
                    placeholder="HH:MM (e.g. 15:30)"
                    placeholderTextColor={Colors.textMuted}
                    style={[styles.modalInput, styles.addTimeInput]}
                  />
                  <Pressable
                    onPress={handleAddWaterReminderTime}
                    style={styles.addTimeBtn}
                  >
                    <Text style={styles.addTimeBtnText}>+ Add Time</Text>
                  </Pressable>
                </View>

                <AppButton
                  title="Save Water Schedule"
                  onPress={() => void handleSaveWaterSchedule()}
                />
                <AppButton
                  title="Close"
                  onPress={() => setHabitModal(null)}
                  variant="secondary"
                />
              </ScrollView>
            ) : habitModal === 'steps' ? (
              <>
                <View style={styles.stepModalHeader}>
                  <Text style={styles.modalTitle}>Automatic Step Monitor</Text>
                  <View
                    style={[
                      styles.sensorPill,
                      (sensorStatus === 'live' || sensorStatus === 'ios_synced') &&
                        styles.sensorPillLive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sensorPillText,
                        (sensorStatus === 'live' || sensorStatus === 'ios_synced') &&
                          styles.sensorPillTextLive,
                      ]}
                    >
                      {sensorStatus === 'live' || sensorStatus === 'ios_synced'
                        ? '● Auto Active'
                        : sensorStatus === 'permission_denied'
                        ? 'Permission Needed'
                        : 'Sensor Inactive'}
                    </Text>
                  </View>
                </View>

                <View style={styles.stepHeroBox}>
                  <Text style={styles.stepHeroCount}>
                    {displayedSteps.toLocaleString()}
                  </Text>
                  <Text style={styles.stepHeroSub}>
                    steps today • ~{(displayedSteps * 0.00075).toFixed(2)} km • ~
                    {Math.round(displayedSteps * 0.04)} kcal
                  </Text>
                  <View style={styles.stepGoalTrack}>
                    <View
                      style={[
                        styles.stepGoalFill,
                        {
                          width: `${Math.min(
                            100,
                            Math.round((displayedSteps / 8000) * 100)
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.stepGoalText}>
                    {Math.min(100, Math.round((displayedSteps / 8000) * 100))}% of 8,000 daily goal
                  </Text>
                </View>

                <Text style={styles.modalDesc}>
                  {sensorStatus === 'ios_synced'
                    ? 'Automatically synced with your phone motion sensor.'
                    : sensorStatus === 'live'
                    ? 'Automatically counting steps live from your phone motion sensor and saving progress.'
                    : sensorStatus === 'permission_denied'
                    ? 'Grant Physical Activity permission so your phone can count steps automatically.'
                    : 'Your phone motion sensor is not active in this build yet. Reinstall the updated APK or sync your step count below.'}
                </Text>

                {sensorStatus === 'permission_denied' ? (
                  <AppButton
                    title="Enable Automatic Step Sensor"
                    onPress={() => void handleEnableStepSensor()}
                  />
                ) : null}

                {showManualStepEdit ? (
                  <>
                    <TextInput
                      value={stepsInput}
                      onChangeText={(t) => setStepsInput(t.replace(/\D/g, ''))}
                      placeholder="Sync total steps (e.g. 6450)"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                      style={styles.modalInput}
                    />
                    <AppButton
                      title="Save Synced Steps"
                      onPress={() => void handleSaveSteps()}
                    />
                  </>
                ) : (
                  <Pressable
                    onPress={() => setShowManualStepEdit(true)}
                    style={styles.manualSyncLink}
                  >
                    <Text style={styles.manualSyncLinkText}>
                      Sync / adjust step count manually
                    </Text>
                  </Pressable>
                )}

                <AppButton
                  title="Done"
                  onPress={() => setHabitModal(null)}
                  variant="secondary"
                />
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
  stepModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sensorPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.warningMuted,
  },
  sensorPillLive: {
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  sensorPillText: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.warning,
    fontWeight: '700',
  },
  sensorPillTextLive: {
    color: Colors.accent,
  },
  stepHeroBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  stepHeroCount: {
    ...Typography.hero,
    fontSize: 34,
    color: Colors.accent,
  },
  stepHeroSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  stepGoalTrack: {
    width: '100%',
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceElevated,
    overflow: 'hidden',
    marginTop: Spacing.xs,
  },
  stepGoalFill: {
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: Colors.accent,
  },
  stepGoalText: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textMuted,
  },
  manualSyncLink: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  manualSyncLinkText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
  waterModalScroll: {
    gap: Spacing.md,
  },
  waterBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    marginTop: Spacing.xs,
  },
  waterActionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  waterActionBtnPrimary: {
    flex: 1.5,
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  waterActionText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  waterActionPrimaryText: {
    ...Typography.caption,
    color: Colors.accentTextOn,
    fontWeight: '800',
  },
  waterSectionLbl: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  waterGoalRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  waterGoalChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  waterGoalChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  waterGoalChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  waterGoalChipTextActive: {
    color: Colors.accentTextOn,
  },
  waterTimesLogBox: {
    gap: 6,
  },
  waterChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  loggedTimeChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.infoMuted,
  },
  loggedTimeText: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.info,
    fontWeight: '700',
  },
  waterReminderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  remTimeChip: {
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  remTimeText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.accent,
    fontWeight: '700',
  },
  addTimeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  addTimeInput: {
    flex: 1,
  },
  addTimeBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  addTimeBtnText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
});

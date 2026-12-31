import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import type {
  ContentItem,
  ContentType,
  DailyLog,
  DietPreference,
  EquipmentType,
  FitnessGoal,
  MuscleGroup,
  RawPrEquipment,
  UserProfile,
  WorkoutExerciseLog,
} from '@/types/models';
import { getBmiCategoryLabel } from '@/utils/bmi';
import {
  classifyExercise,
  computeMacroTargets,
  estimate1RM,
  getDietPreferenceLabel,
  getEquipmentLabel,
  getGoalLabel,
  isMachineExerciseName,
  MUSCLE_GROUPS,
  normalizeExerciseKey,
  parseDietMealsFromContent,
  parseExercisesFromContent,
} from '@/utils/fitness';
import {
  cancelScheduledRestNotification,
  scheduleRestCompleteNotification,
  triggerForegroundRestBuzz,
} from '@/utils/restTimerNotifications';
import { getContentTypeLabel, getPlanLevelLabel } from '@/utils/subscription';

type ContentSectionProps = {
  title: string;
  type: ContentType;
  items: ContentItem[];
  selectedDay: number | null;
  profile: UserProfile | null;
  todayLog: DailyLog;
  onToggleComplete: (item: ContentItem) => Promise<void>;
  onSaveWorkoutLog: (
    item: ContentItem,
    exercises: WorkoutExerciseLog[]
  ) => Promise<{
    totalVolume: number;
    newPrExercises: string[];
    skippedMachineExercises: string[];
  }>;
  onUpdateDailyLog: (patch: Partial<DailyLog>) => Promise<void>;
  onUpdateNutritionPrefs: (patch: {
    fitnessGoal?: FitnessGoal;
    dietPreference?: DietPreference;
  }) => Promise<void>;
};

const TYPE_ICON: Record<ContentType, keyof typeof Ionicons.glyphMap> = {
  workout: 'barbell-outline',
  diet: 'nutrition-outline',
  tip: 'bulb-outline',
};

const REST_PRESETS = [30, 60, 90, 120];

type ExerciseDraft = {
  name: string;
  target: string;
  equipment: EquipmentType;
  muscleGroup: MuscleGroup;
  sets: { weight: string; reps: string }[];
};

export const ContentSection = React.memo(function ContentSection({
  title,
  type,
  items,
  selectedDay,
  profile,
  todayLog,
  onToggleComplete,
  onSaveWorkoutLog,
  onUpdateDailyLog,
  onUpdateNutritionPrefs,
}: ContentSectionProps) {
  const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Workout Logger state
  const [exerciseDrafts, setExerciseDrafts] = useState<ExerciseDraft[]>([]);
  const [customExName, setCustomExName] = useState('');
  const [customExEquipment, setCustomExEquipment] = useState<RawPrEquipment>('barbell');
  const [customExMuscle, setCustomExMuscle] = useState<MuscleGroup>('chest');
  const [savingWorkout, setSavingWorkout] = useState(false);

  // Rest Timer state (wall-clock accurate + OS notification buzz)
  const [restDuration, setRestDuration] = useState(60);
  const [restRemaining, setRestRemaining] = useState(60);
  const [restRunning, setRestRunning] = useState(false);
  const [restFinishedBanner, setRestFinishedBanner] = useState(false);
  const restEndAtRef = useRef<number | null>(null);
  const restStartSecondsRef = useRef<number>(60);
  const restNotifIdRef = useRef<string | null>(null);
  const selectedTitleRef = useRef<string | undefined>(undefined);

  // Diet quick extra log state
  const [extraCalInput, setExtraCalInput] = useState('');
  const [extraProtInput, setExtraProtInput] = useState('');
  const [savingDiet, setSavingDiet] = useState(false);

  useEffect(() => {
    selectedTitleRef.current = selectedItem?.title;
  }, [selectedItem]);

  // Pre-index last weight & reps per exercise once per workoutLogs update for O(1) lookup
  const lastPerformanceMap = useMemo(() => {
    const map = new Map<string, { weight: number; reps: number; date: string }>();
    for (const log of profile?.workoutLogs || []) {
      for (const ex of log.exercises || []) {
        const key = normalizeExerciseKey(ex.name);
        if (map.has(key)) continue;
        const bestSet = [...(ex.sets || [])]
          .filter((s) => s.weight > 0 || s.reps > 0)
          .sort((a, b) => b.weight - a.weight)[0];
        if (bestSet) {
          map.set(key, {
            weight: bestSet.weight,
            reps: bestSet.reps,
            date: log.date,
          });
        }
      }
    }
    return map;
  }, [profile?.workoutLogs]);

  useEffect(() => {
    if (!restRunning) return;

    if (!restEndAtRef.current) {
      restEndAtRef.current = Date.now() + restStartSecondsRef.current * 1000;
    }

    const syncClock = () => {
      if (!restEndAtRef.current) return;
      const secsLeft = Math.ceil((restEndAtRef.current - Date.now()) / 1000);
      if (secsLeft <= 0) {
        restEndAtRef.current = null;
        restNotifIdRef.current = null;
        setRestRemaining(0);
        setRestRunning(false);
        setRestFinishedBanner(true);
        triggerForegroundRestBuzz(selectedTitleRef.current);
      } else {
        setRestRemaining(secsLeft);
      }
    };

    const interval = setInterval(syncClock, 500);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncClock();
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [restRunning]);

  const stopAndClearTimerNotification = () => {
    restEndAtRef.current = null;
    if (restNotifIdRef.current) {
      void cancelScheduledRestNotification(restNotifIdRef.current);
      restNotifIdRef.current = null;
    }
  };

  const handleToggleRestTimer = () => {
    if (restRunning) {
      setRestRunning(false);
      stopAndClearTimerNotification();
      return;
    }

    const secondsToRun = restRemaining > 0 ? restRemaining : restDuration;
    restStartSecondsRef.current = secondsToRun;
    setRestFinishedBanner(false);
    setRestRemaining(secondsToRun);
    setRestRunning(true);

    void scheduleRestCompleteNotification(secondsToRun, selectedItem?.title).then(
      (id) => {
        if (id) {
          restNotifIdRef.current = id;
        }
      }
    );
  };

  const selectRestPreset = (sec: number) => {
    stopAndClearTimerNotification();
    setRestRunning(false);
    setRestFinishedBanner(false);
    setRestDuration(sec);
    setRestRemaining(sec);
  };

  const closeDetailModal = () => {
    stopAndClearTimerNotification();
    setRestRunning(false);
    setRestFinishedBanner(false);
    setSelectedItem(null);
  };

  const openModal = (item: ContentItem) => {
    stopAndClearTimerNotification();
    setSelectedItem(item);
    setRestRunning(false);
    setRestFinishedBanner(false);
    setRestRemaining(restDuration);

    if (item.type === 'workout') {
      const parsed = parseExercisesFromContent(item.content, item.title);
      const drafts: ExerciseDraft[] = parsed.map((ex) => {
        const last = lastPerformanceMap.get(normalizeExerciseKey(ex.name));
        const classified = classifyExercise(ex.name);
        return {
          name: ex.name,
          target: ex.target,
          equipment: classified.equipment,
          muscleGroup: classified.muscleGroup,
          sets: Array.from({ length: Math.min(ex.defaultSets, 4) }, () => ({
            weight: last?.weight ? String(last.weight) : '',
            reps: String(last?.reps || ex.defaultReps || 10),
          })),
        };
      });
      setExerciseDrafts(drafts);
      setCustomExName('');
    }
  };

  const handleToggleItemDone = async (item: ContentItem) => {
    setTogglingId(item.id);
    try {
      await onToggleComplete(item);
    } finally {
      setTogglingId(null);
    }
  };

  const handleOpenVideo = async (url?: string) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Link Error', 'Could not open the demo video link.');
    }
  };

  const handleUpdateSet = (
    exIdx: number,
    setIdx: number,
    field: 'weight' | 'reps',
    value: string
  ) => {
    const clean = value.replace(/[^0-9.]/g, '');
    setExerciseDrafts((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, si) =>
                si !== setIdx ? s : { ...s, [field]: clean }
              ),
            }
      )
    );
  };

  const handleAddSet = (exIdx: number) => {
    setExerciseDrafts((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const lastSet = ex.sets[ex.sets.length - 1] || { weight: '', reps: '10' };
        return { ...ex, sets: [...ex.sets, { ...lastSet }] };
      })
    );
  };

  const handleAddCustomExercise = () => {
    const trimmed = customExName.trim();
    if (!trimmed) return;
    if (isMachineExerciseName(trimmed)) {
      Alert.alert(
        'Raw Barbell & Dumbbell Only',
        'Machine and cable exercises cannot be added for PRs. Enter a raw Barbell or Dumbbell lift.'
      );
      return;
    }
    const last = lastPerformanceMap.get(normalizeExerciseKey(trimmed));
    setExerciseDrafts((prev) => [
      ...prev,
      {
        name: trimmed,
        target: `${customExEquipment === 'barbell' ? 'Barbell' : 'Dumbbell'} • Raw PR`,
        equipment: customExEquipment,
        muscleGroup: customExMuscle,
        sets: [
          {
            weight: last?.weight ? String(last.weight) : '',
            reps: String(last?.reps || 10),
          },
        ],
      },
    ]);
    setCustomExName('');
  };

  const handleSaveWorkout = async () => {
    if (!selectedItem) return;
    const payload: WorkoutExerciseLog[] = exerciseDrafts
      .map((ex) => ({
        name: ex.name,
        target: ex.target,
        equipment: ex.equipment,
        muscleGroup: ex.muscleGroup,
        sets: ex.sets
          .map((s) => ({
            weight: Number(s.weight) || 0,
            reps: Number(s.reps) || 0,
          }))
          .filter((s) => s.weight > 0 || s.reps > 0),
      }))
      .filter((ex) => ex.sets.length > 0);

    if (payload.length === 0) {
      Alert.alert(
        'Log at Least One Set',
        'Enter reps or weight for at least one exercise before saving.'
      );
      return;
    }

    setSavingWorkout(true);
    try {
      const res = await onSaveWorkoutLog(selectedItem, payload);
      closeDetailModal();
      const machineNote =
        res.skippedMachineExercises.length > 0
          ? `\n(Machine lifts excluded from PRs: ${res.skippedMachineExercises.join(', ')})`
          : '';
      if (res.newPrExercises.length > 0) {
        Alert.alert(
          'New Raw PR! 🏆',
          `Total Volume: ${res.totalVolume} kg\nNew PR on: ${res.newPrExercises.join(', ')}${machineNote}`
        );
      } else {
        Alert.alert(
          'Workout Saved',
          `Logged ${res.totalVolume} kg total volume.${machineNote}`
        );
      }
    } catch {
      Alert.alert('Save Failed', 'Could not save your workout log.');
    } finally {
      setSavingWorkout(false);
    }
  };

  const macroTargets = useMemo(
    () =>
      computeMacroTargets({
        weight: profile?.weight,
        height: profile?.height,
        bmiCategory: profile?.bmiCategory,
        goal: profile?.fitnessGoal,
      }),
    [profile?.bmiCategory, profile?.fitnessGoal, profile?.height, profile?.weight]
  );

  const dietPref: DietPreference = profile?.dietPreference || 'veg';

  const parsedMeals = useMemo(
    () =>
      selectedItem?.type === 'diet'
        ? parseDietMealsFromContent(selectedItem.content, selectedItem.description)
        : [],
    [selectedItem]
  );

  const handleToggleMealEaten = async (mealId: string) => {
    const exists = todayLog.eatenMeals.includes(mealId);
    const nextMeals = exists
      ? todayLog.eatenMeals.filter((id) => id !== mealId)
      : [...todayLog.eatenMeals, mealId];
    await onUpdateDailyLog({ eatenMeals: nextMeals });
  };

  const handleAddQuickMacro = async () => {
    const addCal = Number(extraCalInput) || 0;
    const addProt = Number(extraProtInput) || 0;
    if (addCal <= 0 && addProt <= 0) return;

    setSavingDiet(true);
    try {
      await onUpdateDailyLog({
        extraCalories: (todayLog.extraCalories || 0) + addCal,
        extraProtein: (todayLog.extraProtein || 0) + addProt,
      });
      setExtraCalInput('');
      setExtraProtInput('');
    } finally {
      setSavingDiet(false);
    }
  };

  const estimatedMealCalories =
    parsedMeals.length > 0
      ? Math.round(
          (macroTargets.calories / parsedMeals.length) *
            parsedMeals.filter((m) => todayLog.eatenMeals.includes(m.id)).length
        ) + (todayLog.extraCalories || 0)
      : todayLog.extraCalories || 0;

  const estimatedMealProtein =
    parsedMeals.length > 0
      ? Math.round(
          (macroTargets.protein / parsedMeals.length) *
            parsedMeals.filter((m) => todayLog.eatenMeals.includes(m.id)).length
        ) + (todayLog.extraProtein || 0)
      : todayLog.extraProtein || 0;

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <View style={styles.iconWrap}>
            <Ionicons name={TYPE_ICON[type]} size={18} color={Colors.accent} />
          </View>
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        <Text style={styles.countText}>{items.length}</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            {selectedDay
              ? `No ${title.toLowerCase()} published for Day ${selectedDay} in your plan and BMI category yet.`
              : 'Select an unlocked day above to view today’s guidance.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item) => {
            const isDone = todayLog.completedContentIds.includes(item.id);
            return (
              <View
                key={item.id}
                style={[styles.itemCard, isDone && styles.itemCardDone]}
              >
                <Pressable
                  onPress={() => openModal(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.title}`}
                  style={({ pressed }) => [styles.itemPressable, pressed && styles.itemPressed]}
                >
                  <View style={styles.itemTop}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Badge label={getPlanLevelLabel(item.planLevel)} tone="accent" />
                  </View>
                  <Text style={styles.itemDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                </Pressable>

                <View style={styles.itemFooter}>
                  <Text style={styles.itemMeta}>
                    Day {item.dayNumber} • {getBmiCategoryLabel(item.bmiCategory)}
                  </Text>
                  <View style={styles.footerActions}>
                    <Pressable
                      onPress={() => void handleToggleItemDone(item)}
                      disabled={togglingId === item.id}
                      accessibilityRole="button"
                      accessibilityLabel={isDone ? 'Mark undone' : 'Mark done'}
                      style={[styles.donePill, isDone && styles.donePillActive]}
                    >
                      <Ionicons
                        name={isDone ? 'checkmark-circle' : 'ellipse-outline'}
                        size={15}
                        color={isDone ? Colors.accentTextOn : Colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.donePillText,
                          isDone && styles.donePillTextActive,
                        ]}
                      >
                        {isDone ? 'Done' : 'Mark Done'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => openModal(item)}
                      hitSlop={6}
                      style={styles.openPill}
                    >
                      <Text style={styles.openPillText}>
                        {item.type === 'workout'
                          ? 'Log'
                          : item.type === 'diet'
                          ? 'Track'
                          : 'Read'}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={Colors.accent}
                      />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={closeDetailModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {selectedItem ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeaderText}>
                    <Text style={styles.modalOverline}>
                      {getContentTypeLabel(selectedItem.type)} • Day {selectedItem.dayNumber}
                    </Text>
                    <Text style={styles.modalTitle}>{selectedItem.title}</Text>
                  </View>
                  <Pressable
                    onPress={closeDetailModal}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Close details"
                    style={styles.closeBtn}
                  >
                    <Ionicons name="close" size={20} color={Colors.textPrimary} />
                  </Pressable>
                </View>

                <View style={styles.modalBadges}>
                  <Badge
                    label={getPlanLevelLabel(selectedItem.planLevel)}
                    tone="accent"
                  />
                  <Badge
                    label={getBmiCategoryLabel(selectedItem.bmiCategory)}
                    tone="info"
                  />
                  {selectedItem.videoUrl ? (
                    <Pressable
                      onPress={() => void handleOpenVideo(selectedItem.videoUrl)}
                      style={styles.videoBadge}
                    >
                      <Ionicons name="play-circle" size={14} color={Colors.accent} />
                      <Text style={styles.videoBadgeText}>Form Video</Text>
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.summaryBox}>
                    <Text style={styles.summaryText}>{selectedItem.description}</Text>
                  </View>

                  {selectedItem.formCues ? (
                    <View style={styles.cueBox}>
                      <Text style={styles.cueLabel}>Form Cues</Text>
                      <Text style={styles.cueText}>{selectedItem.formCues}</Text>
                    </View>
                  ) : null}

                  {/* WORKOUT INTERACTIVE LOGGER + REST TIMER */}
                  {selectedItem.type === 'workout' ? (
                    <>
                      <View style={styles.timerCard}>
                        <View style={styles.timerTop}>
                          <View style={styles.timerTitleRow}>
                            <Ionicons
                              name="timer-outline"
                              size={16}
                              color={Colors.accent}
                            />
                            <Text style={styles.timerTitle}>Rest Timer</Text>
                          </View>
                          <Text style={styles.timerClock}>
                            {Math.floor(restRemaining / 60)}:
                            {String(restRemaining % 60).padStart(2, '0')}
                          </Text>
                        </View>
                        {restFinishedBanner ? (
                          <View style={styles.restDoneBanner}>
                            <Text style={styles.restDoneText}>
                              🔔 Rest complete — start your next set!
                            </Text>
                          </View>
                        ) : null}
                        <View style={styles.timerPresets}>
                          {REST_PRESETS.map((sec) => {
                            const active = restDuration === sec;
                            return (
                              <Pressable
                                key={sec}
                                onPress={() => selectRestPreset(sec)}
                                style={[
                                  styles.presetChip,
                                  active && styles.presetChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.presetText,
                                    active && styles.presetTextActive,
                                  ]}
                                >
                                  {sec}s
                                </Text>
                              </Pressable>
                            );
                          })}
                          <Pressable
                            onPress={handleToggleRestTimer}
                            style={styles.timerActionBtn}
                          >
                            <Text style={styles.timerActionText}>
                              {restRunning ? 'Pause' : 'Start'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>

                      <View style={styles.loggerSection}>
                        <Text style={styles.detailLabel}>
                          Workout Logger (Barbell & Dumbbell count toward PR)
                        </Text>
                        {exerciseDrafts.map((ex, exIdx) => {
                          const lastPerf = lastPerformanceMap.get(
                            normalizeExerciseKey(ex.name)
                          );
                          const isPrEligible =
                            ex.equipment === 'barbell' || ex.equipment === 'dumbbell';
                          const existingPr =
                            profile?.personalRecords?.[normalizeExerciseKey(ex.name)];
                          const currentBest1RM = Math.max(
                            0,
                            ...ex.sets.map((s) =>
                              estimate1RM(Number(s.weight) || 0, Number(s.reps) || 0)
                            )
                          );
                          const isBeatingPr =
                            isPrEligible &&
                            currentBest1RM > 0 &&
                            (!existingPr || currentBest1RM > existingPr.estimated1RM);

                          return (
                            <View key={`${ex.name}_${exIdx}`} style={styles.exCard}>
                              <View style={styles.exHeader}>
                                <View style={styles.exTitleWrap}>
                                  <Text style={styles.exName}>{ex.name}</Text>
                                  <Text style={styles.exTarget}>
                                    {getEquipmentLabel(ex.equipment)} • Target: {ex.target}
                                    {lastPerf
                                      ? ` • Last: ${lastPerf.weight} kg × ${lastPerf.reps}`
                                      : ''}
                                  </Text>
                                </View>
                                {!isPrEligible ? (
                                  <Badge label="No PR" tone="neutral" />
                                ) : isBeatingPr ? (
                                  <Badge label="Raw PR 🏆" tone="accent" />
                                ) : existingPr ? (
                                  <Badge
                                    label={`PR ${existingPr.maxWeight}kg`}
                                    tone="neutral"
                                  />
                                ) : null}
                              </View>

                              {ex.sets.map((s, setIdx) => (
                                <View key={setIdx} style={styles.setRow}>
                                  <Text style={styles.setNum}>Set {setIdx + 1}</Text>
                                  <TextInput
                                    value={s.weight}
                                    onChangeText={(val) =>
                                      handleUpdateSet(exIdx, setIdx, 'weight', val)
                                    }
                                    placeholder="kg"
                                    placeholderTextColor={Colors.textMuted}
                                    keyboardType="decimal-pad"
                                    style={styles.setInput}
                                  />
                                  <Text style={styles.setTimes}>×</Text>
                                  <TextInput
                                    value={s.reps}
                                    onChangeText={(val) =>
                                      handleUpdateSet(exIdx, setIdx, 'reps', val)
                                    }
                                    placeholder="reps"
                                    placeholderTextColor={Colors.textMuted}
                                    keyboardType="number-pad"
                                    style={styles.setInput}
                                  />
                                </View>
                              ))}

                              <Pressable
                                onPress={() => handleAddSet(exIdx)}
                                style={styles.addSetBtn}
                              >
                                <Ionicons
                                  name="add-circle-outline"
                                  size={14}
                                  color={Colors.accent}
                                />
                                <Text style={styles.addSetText}>Add Set</Text>
                              </Pressable>
                            </View>
                          );
                        })}

                        <View style={styles.customExCard}>
                          <Text style={styles.customExLabel}>
                            Add Raw Exercise (Barbell / Dumbbell Only)
                          </Text>
                          <View style={styles.prefRow}>
                            {(['barbell', 'dumbbell'] as RawPrEquipment[]).map((eq) => (
                              <Pressable
                                key={eq}
                                onPress={() => setCustomExEquipment(eq)}
                                style={[
                                  styles.prefChip,
                                  customExEquipment === eq && styles.prefChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.prefChipText,
                                    customExEquipment === eq &&
                                      styles.prefChipTextActive,
                                  ]}
                                >
                                  {eq === 'barbell' ? 'Barbell' : 'Dumbbell'}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.musclePickRow}
                          >
                            {MUSCLE_GROUPS.map((mg) => (
                              <Pressable
                                key={mg.key}
                                onPress={() => setCustomExMuscle(mg.key)}
                                style={[
                                  styles.musclePickChip,
                                  customExMuscle === mg.key && styles.prefChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.prefChipText,
                                    customExMuscle === mg.key &&
                                      styles.prefChipTextActive,
                                  ]}
                                >
                                  {mg.label}
                                </Text>
                              </Pressable>
                            ))}
                          </ScrollView>
                          <View style={styles.customExRow}>
                            <TextInput
                              value={customExName}
                              onChangeText={setCustomExName}
                              placeholder="e.g. Bench Press or Dumbbell Curl"
                              placeholderTextColor={Colors.textMuted}
                              style={[styles.setInput, styles.customExInput]}
                            />
                            <Pressable
                              onPress={handleAddCustomExercise}
                              style={styles.addExBtn}
                            >
                              <Text style={styles.addExBtnText}>+ Add</Text>
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    </>
                  ) : null}

                  {/* DIET PLAN COMPANION (KEPT INSIDE DIET PLAN SECTION) */}
                  {selectedItem.type === 'diet' ? (
                    <View style={styles.dietSection}>
                      <View style={styles.macroCard}>
                        <View style={styles.macroHeader}>
                          <Text style={styles.detailLabel}>
                            Daily Targets ({getGoalLabel(macroTargets.goal)})
                          </Text>
                          <Text style={styles.macroProgressText}>
                            {estimatedMealCalories} / {macroTargets.calories} kcal
                          </Text>
                        </View>

                        <View style={styles.macroGrid}>
                          <View style={styles.macroTile}>
                            <Text style={styles.macroVal}>
                              {macroTargets.calories}
                            </Text>
                            <Text style={styles.macroLbl}>kcal</Text>
                          </View>
                          <View style={styles.macroTile}>
                            <Text style={styles.macroVal}>
                              {estimatedMealProtein}/{macroTargets.protein}g
                            </Text>
                            <Text style={styles.macroLbl}>Protein</Text>
                          </View>
                          <View style={styles.macroTile}>
                            <Text style={styles.macroVal}>
                              {macroTargets.carbs}g
                            </Text>
                            <Text style={styles.macroLbl}>Carbs</Text>
                          </View>
                          <View style={styles.macroTile}>
                            <Text style={styles.macroVal}>
                              {macroTargets.fats}g
                            </Text>
                            <Text style={styles.macroLbl}>Fats</Text>
                          </View>
                        </View>

                        <View style={styles.prefRow}>
                          {(['fat_loss', 'maintenance', 'muscle_gain'] as FitnessGoal[]).map(
                            (g) => (
                              <Pressable
                                key={g}
                                onPress={() =>
                                  void onUpdateNutritionPrefs({ fitnessGoal: g })
                                }
                                style={[
                                  styles.prefChip,
                                  macroTargets.goal === g && styles.prefChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.prefChipText,
                                    macroTargets.goal === g &&
                                      styles.prefChipTextActive,
                                  ]}
                                >
                                  {getGoalLabel(g)}
                                </Text>
                              </Pressable>
                            )
                          )}
                        </View>

                        <View style={styles.prefRow}>
                          {(['veg', 'non_veg', 'eggetarian'] as DietPreference[]).map(
                            (p) => (
                              <Pressable
                                key={p}
                                onPress={() =>
                                  void onUpdateNutritionPrefs({ dietPreference: p })
                                }
                                style={[
                                  styles.prefChip,
                                  dietPref === p && styles.prefChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.prefChipText,
                                    dietPref === p && styles.prefChipTextActive,
                                  ]}
                                >
                                  {getDietPreferenceLabel(p)}
                                </Text>
                              </Pressable>
                            )
                          )}
                        </View>
                      </View>

                      <Text style={styles.detailLabel}>
                        Trainer Meals — Mark as Eaten
                      </Text>
                      {parsedMeals.map((meal) => {
                        const eaten = todayLog.eatenMeals.includes(meal.id);
                        return (
                          <Pressable
                            key={meal.id}
                            onPress={() => void handleToggleMealEaten(meal.id)}
                            style={[styles.mealCard, eaten && styles.mealCardEaten]}
                          >
                            <View style={styles.mealTop}>
                              <View style={styles.mealTitleRow}>
                                <Ionicons
                                  name={
                                    eaten ? 'checkbox' : 'square-outline'
                                  }
                                  size={18}
                                  color={eaten ? Colors.accent : Colors.textMuted}
                                />
                                <Text style={styles.mealLabel}>{meal.label}</Text>
                              </View>
                              <Text
                                style={[
                                  styles.mealStatus,
                                  eaten && styles.mealStatusEaten,
                                ]}
                              >
                                {eaten ? 'Eaten' : 'Pending'}
                              </Text>
                            </View>
                            <Text style={styles.mealDetail}>{meal.detail}</Text>
                            <Text style={styles.mealSwap}>
                              {meal.swapHint[dietPref]}
                            </Text>
                          </Pressable>
                        );
                      })}

                      <View style={styles.quickMacroBox}>
                        <Text style={styles.detailLabel}>Quick Macro Add</Text>
                        <View style={styles.quickMacroRow}>
                          <TextInput
                            value={extraCalInput}
                            onChangeText={(v) =>
                              setExtraCalInput(v.replace(/\D/g, ''))
                            }
                            placeholder="+ kcal"
                            placeholderTextColor={Colors.textMuted}
                            keyboardType="number-pad"
                            style={[styles.setInput, styles.quickInput]}
                          />
                          <TextInput
                            value={extraProtInput}
                            onChangeText={(v) =>
                              setExtraProtInput(v.replace(/\D/g, ''))
                            }
                            placeholder="+ protein (g)"
                            placeholderTextColor={Colors.textMuted}
                            keyboardType="number-pad"
                            style={[styles.setInput, styles.quickInput]}
                          />
                          <Pressable
                            onPress={() => void handleAddQuickMacro()}
                            disabled={savingDiet}
                            style={styles.addExBtn}
                          >
                            <Text style={styles.addExBtnText}>Log</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ) : null}

                  {selectedItem.content ? (
                    <View style={styles.detailBox}>
                      <Text style={styles.detailLabel}>
                        {selectedItem.type === 'diet'
                          ? 'Trainer Full Notes'
                          : 'Full Instructions'}
                      </Text>
                      <Text style={styles.detailBody}>{selectedItem.content}</Text>
                    </View>
                  ) : null}
                </ScrollView>

                <View style={styles.modalActions}>
                  {selectedItem.type === 'workout' ? (
                    <AppButton
                      title="Save Workout & Mark Done"
                      onPress={() => void handleSaveWorkout()}
                      loading={savingWorkout}
                    />
                  ) : (
                    <AppButton
                      title={
                        todayLog.completedContentIds.includes(selectedItem.id)
                          ? 'Completed ✓'
                          : selectedItem.type === 'diet'
                          ? 'Mark Diet Plan Done'
                          : 'Mark Tip Done'
                      }
                      onPress={() => {
                        void handleToggleItemDone(selectedItem);
                        setSelectedItem(null);
                      }}
                    />
                  )}
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </Card>
  );
});

const styles = StyleSheet.create({
  sectionCard: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  countText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  emptyBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  list: {
    gap: Spacing.sm,
  },
  itemCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  itemCardDone: {
    borderColor: Colors.accentBorder,
  },
  itemPressable: {
    gap: Spacing.xs + 2,
  },
  itemPressed: {
    opacity: 0.85,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  itemTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    flex: 1,
  },
  itemDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  itemMeta: {
    ...Typography.overline,
    color: Colors.textMuted,
    fontSize: 10,
    flexShrink: 1,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  donePillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  donePillText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  donePillTextActive: {
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  openPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  openPillText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.accent,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.74)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    maxHeight: '90%',
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  modalHeaderText: {
    flex: 1,
    gap: 4,
  },
  modalOverline: {
    ...Typography.overline,
    color: Colors.accent,
  },
  modalTitle: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  videoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  videoBadgeText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.accent,
    fontWeight: '700',
  },
  modalScroll: {
    maxHeight: 460,
  },
  modalScrollContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  summaryBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  summaryText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
  cueBox: {
    backgroundColor: Colors.infoMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
  cueLabel: {
    ...Typography.overline,
    color: Colors.info,
  },
  cueText: {
    ...Typography.caption,
    color: Colors.textPrimary,
  },
  timerCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  timerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  timerClock: {
    ...Typography.h2,
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  timerPresets: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  presetChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetChipActive: {
    borderColor: Colors.accentBorder,
    backgroundColor: Colors.accentMuted,
  },
  presetText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  presetTextActive: {
    color: Colors.accent,
  },
  timerActionBtn: {
    marginLeft: 'auto',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.accent,
  },
  timerActionText: {
    ...Typography.caption,
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  loggerSection: {
    gap: Spacing.sm,
  },
  exCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  exHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  exTitleWrap: {
    flex: 1,
    gap: 2,
  },
  exName: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  exTarget: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  setNum: {
    ...Typography.caption,
    color: Colors.textMuted,
    width: 44,
  },
  setInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    color: Colors.textPrimary,
    ...Typography.caption,
    textAlign: 'center',
  },
  setTimes: {
    ...Typography.body,
    color: Colors.textMuted,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  addSetText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  customExRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  customExInput: {
    textAlign: 'left',
    paddingVertical: 8,
  },
  addExBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  addExBtnText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  restDoneBanner: {
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
  },
  restDoneText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
    textAlign: 'center',
  },
  customExCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  customExLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  musclePickRow: {
    gap: Spacing.xs,
  },
  musclePickChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dietSection: {
    gap: Spacing.sm,
  },
  macroCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  macroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroProgressText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  macroGrid: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  macroTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  macroVal: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  macroLbl: {
    ...Typography.overline,
    color: Colors.textMuted,
    fontSize: 9,
  },
  prefRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  prefChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  prefChipActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.accentBorder,
  },
  prefChipText: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  prefChipTextActive: {
    color: Colors.accent,
    fontWeight: '700',
  },
  mealCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: 6,
  },
  mealCardEaten: {
    borderColor: Colors.accentBorder,
    backgroundColor: 'rgba(230, 185, 66, 0.08)',
  },
  mealTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  mealLabel: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  mealStatus: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  mealStatusEaten: {
    color: Colors.accent,
  },
  mealDetail: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  mealSwap: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.info,
  },
  quickMacroBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  quickMacroRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  quickInput: {
    paddingVertical: 8,
  },
  detailBox: {
    gap: Spacing.xs,
  },
  detailLabel: {
    ...Typography.overline,
    color: Colors.textSecondary,
  },
  detailBody: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  modalActions: {
    paddingTop: Spacing.xs,
  },
});

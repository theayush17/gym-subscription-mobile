import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { fetchLeaderboardEntries, saveRawPersonalRecord } from '@/services/firestore';
import type {
  LeaderboardEntry,
  MuscleGroup,
  RawPrEquipment,
} from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import {
  classifyExercise,
  formatPrDisplay,
  getAvailableEquipmentTypes,
  getEquipmentLabel,
  getFilteredRawExercises,
  getMonthlyWorkoutsCount,
  getMuscleGroupLabel,
  MUSCLE_GROUPS,
  rankLeaderboardByPr,
  type RawPrExerciseOption,
} from '@/utils/fitness';
import { getPlanLevelLabel } from '@/utils/subscription';

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState<'pr' | 'consistency'>('pr');
  const [muscleFilter, setMuscleFilter] = useState<'all' | MuscleGroup | null>(null);
  const [equipmentFilter, setEquipmentFilter] = useState<'all' | RawPrEquipment | null>(null);
  const [liftFilter, setLiftFilter] = useState<string | null>(null);

  // Log Raw PR modal (Progressive Category -> Type -> Exercise -> Inputs)
  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prCategoryFilter, setPrCategoryFilter] = useState<'all' | MuscleGroup | null>(null);
  const [prEquipmentFilter, setPrEquipmentFilter] = useState<'all' | RawPrEquipment | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<RawPrExerciseOption | null>(null);
  const [prWeight, setPrWeight] = useState('');
  const [prReps, setPrReps] = useState('1');
  const [prDurationSeconds, setPrDurationSeconds] = useState('');
  const [savingPr, setSavingPr] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    try {
      const rows = await fetchLeaderboardEntries(profile, user?.uid);
      setEntries(rows);
    } finally {
      setLoading(false);
    }
  }, [profile, user]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      void refreshProfile(true);
      await loadLeaderboard();
    } finally {
      setRefreshing(false);
    }
  };

  const openPrModal = () => {
    setPrCategoryFilter(null);
    setPrEquipmentFilter(null);
    setSelectedExercise(null);
    setPrWeight('');
    setPrReps('1');
    setPrDurationSeconds('');
    setPrModalOpen(true);
  };

  const availableEquipmentTypes = useMemo(() => {
    if (muscleFilter === null) return [] as RawPrEquipment[];
    return getAvailableEquipmentTypes(muscleFilter);
  }, [muscleFilter]);

  const availableLiftChips = useMemo(() => {
    if (muscleFilter === null || equipmentFilter === null) return [] as string[];
    const names = new Set<string>(
      getFilteredRawExercises(muscleFilter, equipmentFilter).map((ex) => ex.name)
    );
    for (const entry of entries) {
      for (const pr of Object.values(entry.personalRecords || {})) {
        if (!pr.exerciseName) continue;
        const classified = classifyExercise(
          pr.exerciseName,
          pr.equipment,
          pr.muscleGroup
        );
        if (!classified.prEligible) continue;
        if (muscleFilter !== 'all' && classified.muscleGroup !== muscleFilter) continue;
        if (equipmentFilter !== 'all' && classified.equipment !== equipmentFilter) continue;
        names.add(pr.exerciseName);
      }
    }
    return ['all', ...Array.from(names)];
  }, [entries, equipmentFilter, muscleFilter]);

  const handleSelectMuscleFilter = (nextCat: 'all' | MuscleGroup) => {
    setMuscleFilter(nextCat);
    setEquipmentFilter(null);
    setLiftFilter(null);
  };

  const handleSelectEquipmentFilter = (nextEq: 'all' | RawPrEquipment) => {
    setEquipmentFilter(nextEq);
    setLiftFilter(null);
  };

  const modalEquipmentTypes = useMemo(() => {
    if (prCategoryFilter === null) return [] as RawPrEquipment[];
    return getAvailableEquipmentTypes(prCategoryFilter);
  }, [prCategoryFilter]);

  const modalExercises = useMemo(() => {
    if (prCategoryFilter === null || prEquipmentFilter === null) {
      return [] as RawPrExerciseOption[];
    }
    return getFilteredRawExercises(prCategoryFilter, prEquipmentFilter);
  }, [prCategoryFilter, prEquipmentFilter]);

  const applyModalExercise = (ex: RawPrExerciseOption) => {
    setSelectedExercise(ex);
    if (ex.metricType === 'reps_only' || ex.metricType === 'duration') {
      setPrWeight('');
    }
  };

  const handleSelectModalCategory = (nextCat: 'all' | MuscleGroup) => {
    setPrCategoryFilter(nextCat);
    setPrEquipmentFilter(null);
    setSelectedExercise(null);
  };

  const handleSelectModalEquipment = (nextEq: 'all' | RawPrEquipment) => {
    setPrEquipmentFilter(nextEq);
    setSelectedExercise(null);
  };

  const prRankings = useMemo(
    () =>
      rankLeaderboardByPr(entries, {
        muscleFilter: muscleFilter ?? 'all',
        equipmentFilter: equipmentFilter ?? 'all',
        liftFilter: liftFilter ?? 'all',
      }),
    [entries, equipmentFilter, liftFilter, muscleFilter]
  );

  const handleSaveRawPr = async () => {
    if (!user?.uid || !selectedExercise) return;
    setSavingPr(true);
    try {
      const saved = await saveRawPersonalRecord(user.uid, profile, {
        exerciseName: selectedExercise.name,
        equipment: selectedExercise.equipment,
        muscleGroup: selectedExercise.muscleGroup,
        metricType: selectedExercise.metricType,
        weight: Number(prWeight) || 0,
        reps: Number(prReps) || 0,
        durationSeconds: Number(prDurationSeconds) || 0,
      });
      void refreshProfile(true);
      await loadLeaderboard();
      setPrModalOpen(false);
      setPrCategoryFilter(null);
      setPrEquipmentFilter(null);
      setSelectedExercise(null);
      setPrWeight('');
      setPrReps('1');
      setPrDurationSeconds('');
      const formatted = formatPrDisplay(saved);
      Alert.alert(
        'PR Logged! 🏆',
        `${saved.exerciseName} (${getEquipmentLabel(saved.equipment)}): ${formatted.primary}`
      );
    } catch (error) {
      Alert.alert(
        'Cannot Log PR',
        getFriendlyErrorMessage(error, 'Could not save PR.')
      );
    } finally {
      setSavingPr(false);
    }
  };

  if (loading) {
    return <LoadingOverlay label="Loading PR leaderboard..." />;
  }

  const myWorkoutsThisMonth = getMonthlyWorkoutsCount(profile);
  const challengeGoal = 20;
  const challengePct = Math.min(
    100,
    Math.round((myWorkoutsThisMonth / challengeGoal) * 100)
  );

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <View style={styles.topNav}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Pressable onPress={openPrModal} style={styles.addPrBtn}>
          <Ionicons name="add-circle" size={16} color={Colors.accentTextOn} />
          <Text style={styles.addPrBtnText}>Log Raw PR</Text>
        </Pressable>
      </View>

      <View style={styles.header}>
        <Text style={styles.overline}>Barbell, Dumbbell, Plates & Free Body</Text>
        <Text style={styles.title}>PR Leaderboard</Text>
        <Text style={styles.subtitle}>
          Select muscle category, then type, then lift. Machine weights are excluded.
        </Text>
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeTabs}>
        <Pressable
          onPress={() => setViewMode('pr')}
          style={[styles.modeTab, viewMode === 'pr' && styles.modeTabActive]}
        >
          <Text
            style={[
              styles.modeTabText,
              viewMode === 'pr' && styles.modeTabTextActive,
            ]}
          >
            🏆 PR Rankings
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setViewMode('consistency')}
          style={[
            styles.modeTab,
            viewMode === 'consistency' && styles.modeTabActive,
          ]}
        >
          <Text
            style={[
              styles.modeTabText,
              viewMode === 'consistency' && styles.modeTabTextActive,
            ]}
          >
            🔥 Consistency
          </Text>
        </Pressable>
      </View>

      {viewMode === 'pr' ? (
        <>
          {/* 1. Muscle Category Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {(['all', ...MUSCLE_GROUPS.map((m) => m.key)] as const).map((cat) => {
              const active = muscleFilter === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => handleSelectMuscleFilter(cat)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {cat === 'all' ? 'All Muscles' : getMuscleGroupLabel(cat)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 2. Equipment Type Bar (shown after user selects Muscle Category) */}
          {muscleFilter !== null ? (
            <View style={styles.eqTabs}>
              {(
                [
                  { key: 'all' as const, label: 'All Types' },
                  ...availableEquipmentTypes.map((eq) => ({
                    key: eq,
                    label: getEquipmentLabel(eq),
                  })),
                ]
              ).map((eq) => {
                const active = equipmentFilter === eq.key;
                return (
                  <Pressable
                    key={eq.key}
                    onPress={() => handleSelectEquipmentFilter(eq.key)}
                    style={[styles.eqTab, active && styles.eqTabActive]}
                  >
                    <Text
                      style={[styles.eqTabText, active && styles.eqTabTextActive]}
                    >
                      {eq.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.stepHint}>
              Tap a muscle category above to choose type and lift.
            </Text>
          )}

          {/* 3. Specific Lift Filter Chips (shown after user selects Equipment Type) */}
          {muscleFilter !== null && equipmentFilter !== null ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {availableLiftChips.map((lift) => {
                const active = liftFilter === lift;
                return (
                  <Pressable
                    key={lift}
                    onPress={() => setLiftFilter(lift)}
                    style={[styles.liftChip, active && styles.liftChipActive]}
                  >
                    <Text
                      style={[
                        styles.liftChipText,
                        active && styles.liftChipTextActive,
                      ]}
                    >
                      {lift === 'all' ? 'All Lifts' : lift}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {prRankings.length === 0 ? (
            <EmptyState
              icon="barbell-outline"
              title="No Raw PRs in This Filter"
              message="Log a raw Barbell, Dumbbell, Plates, or Free Body PR using Log Raw PR above."
              actionLabel="Log Raw PR"
              onAction={openPrModal}
            />
          ) : (
            <Card style={styles.listCard}>
              <Text style={styles.sectionTitle}>
                Highest Raw PRs ({prRankings.length})
              </Text>
              {prRankings.map((row, idx) => {
                const isMe = row.uid === user?.uid;
                return (
                  <View
                    key={`${row.uid}_${row.bestPr.exerciseName}`}
                    style={[styles.rankRow, isMe && styles.rankRowMe]}
                  >
                    <View style={styles.rankLeft}>
                      <View
                        style={[
                          styles.rankBadge,
                          idx === 0 && styles.rankGold,
                        ]}
                      >
                        <Text style={styles.rankNum}>#{idx + 1}</Text>
                      </View>
                      <Avatar
                        name={row.name}
                        photoUrl={row.photoUrl}
                        size={36}
                        variant={isMe ? 'solid' : 'accent'}
                      />
                      <View style={styles.rankInfo}>
                        <Text style={styles.rankName} numberOfLines={1}>
                          {row.name} {isMe ? '(You)' : ''}
                        </Text>
                        <Text style={styles.rankMeta} numberOfLines={1}>
                          {row.bestPr.exerciseName} •{' '}
                          {getEquipmentLabel(row.bestPr.equipment)} •{' '}
                          {getMuscleGroupLabel(row.bestPr.muscleGroup)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.prRight}>
                      <Text style={styles.pointsText}>
                        {formatPrDisplay(row.bestPr).primary}
                      </Text>
                      <Text style={styles.e1rmText}>
                        {formatPrDisplay(row.bestPr).secondary}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}
        </>
      ) : (
        <>
          <Card highlighted style={styles.challengeCard}>
            <View style={styles.challengeTop}>
              <View>
                <Text style={styles.challengeTitle}>30-Day Consistency Challenge</Text>
                <Text style={styles.challengeSub}>
                  Complete 20 active training days this month
                </Text>
              </View>
              <Badge label={`🔥 ${profile?.streak || 0}d streak`} tone="accent" />
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${challengePct}%` }]} />
            </View>
            <Text style={styles.progressLabel}>
              {myWorkoutsThisMonth} / {challengeGoal} active days ({challengePct}%)
            </Text>
          </Card>

          <Card style={styles.listCard}>
            <Text style={styles.sectionTitle}>Monthly Consistency Rankings</Text>
            {entries.map((entry, idx) => {
              const isMe = entry.uid === user?.uid;
              return (
                <View
                  key={entry.uid}
                  style={[styles.rankRow, isMe && styles.rankRowMe]}
                >
                  <View style={styles.rankLeft}>
                    <View
                      style={[
                        styles.rankBadge,
                        idx === 0 && styles.rankGold,
                      ]}
                    >
                      <Text style={styles.rankNum}>#{idx + 1}</Text>
                    </View>
                    <Avatar
                      name={entry.name}
                      photoUrl={entry.photoUrl}
                      size={36}
                      variant={isMe ? 'solid' : 'accent'}
                    />
                    <View style={styles.rankInfo}>
                      <Text style={styles.rankName} numberOfLines={1}>
                        {entry.name} {isMe ? '(You)' : ''}
                      </Text>
                      <Text style={styles.rankMeta}>
                        🔥 {entry.streak}d streak • {entry.monthlyWorkouts} active days •{' '}
                        {getPlanLevelLabel(entry.planLevel)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.pointsText}>{entry.monthlyPoints} pts</Text>
                </View>
              );
            })}
          </Card>
        </>
      )}

      {/* Log Raw PR Modal (Category-wise Barbell, Dumbbell & Free Body) */}
      <Modal
        visible={prModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!savingPr) setPrModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              <Text style={styles.modalTitle}>Log Raw PR</Text>
              <Text style={styles.modalSub}>
                Choose a muscle category and type to pick its sub-category exercise. Machine weights are excluded.
              </Text>

              <Text style={styles.fieldLabel}>1. Muscle Category</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {(['all', ...MUSCLE_GROUPS.map((m) => m.key)] as const).map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => handleSelectModalCategory(cat)}
                    style={[
                      styles.filterChip,
                      prCategoryFilter === cat && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        prCategoryFilter === cat && styles.filterChipTextActive,
                      ]}
                    >
                      {cat === 'all' ? 'All Muscles' : getMuscleGroupLabel(cat)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {prCategoryFilter !== null ? (
                <>
                  <Text style={styles.fieldLabel}>2. Equipment Type</Text>
                  <View style={styles.eqTabs}>
                    {(
                      [
                        { key: 'all' as const, label: 'All Types' },
                        ...modalEquipmentTypes.map((eq) => ({
                          key: eq,
                          label: getEquipmentLabel(eq),
                        })),
                      ]
                    ).map((eq) => (
                      <Pressable
                        key={eq.key}
                        onPress={() => handleSelectModalEquipment(eq.key)}
                        style={[
                          styles.eqTab,
                          prEquipmentFilter === eq.key && styles.eqTabActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.eqTabText,
                            prEquipmentFilter === eq.key && styles.eqTabTextActive,
                          ]}
                        >
                          {eq.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={styles.stepHint}>
                  Step 1: Select a muscle category to choose equipment type.
                </Text>
              )}

              {prCategoryFilter !== null && prEquipmentFilter !== null ? (
                <>
                  <Text style={styles.fieldLabel}>
                    3. Exercise Sub-Category ({modalExercises.length})
                  </Text>
                  <View style={styles.exerciseWrap}>
                    {modalExercises.map((ex) => {
                      const active = selectedExercise?.name === ex.name;
                      return (
                        <Pressable
                          key={ex.name}
                          onPress={() => applyModalExercise(ex)}
                          style={[styles.liftChip, active && styles.liftChipActive]}
                        >
                          <Text
                            style={[
                              styles.liftChipText,
                              active && styles.liftChipTextActive,
                            ]}
                          >
                            {ex.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : prCategoryFilter !== null ? (
                <Text style={styles.stepHint}>
                  Step 2: Select an equipment type to choose your exercise.
                </Text>
              ) : null}

              {selectedExercise ? (
                selectedExercise.metricType === 'duration' ||
                selectedExercise.metricType === 'weighted_duration' ? (
                  <View style={styles.weightRepsRow}>
                    {selectedExercise.metricType === 'weighted_duration' ? (
                      <TextInput
                        value={prWeight}
                        onChangeText={(t) => setPrWeight(t.replace(/[^0-9.]/g, ''))}
                        placeholder="Added Weight (kg)"
                        placeholderTextColor={Colors.textMuted}
                        keyboardType="decimal-pad"
                        style={[styles.input, styles.halfInput]}
                      />
                    ) : null}
                    <TextInput
                      value={prDurationSeconds}
                      onChangeText={(t) => setPrDurationSeconds(t.replace(/\D/g, ''))}
                      placeholder="Plank Time (seconds, e.g. 120)"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                      style={[styles.input, styles.halfInput]}
                    />
                  </View>
                ) : selectedExercise.metricType === 'reps_only' ? (
                  <View style={styles.weightRepsRow}>
                    <TextInput
                      value={prReps}
                      onChangeText={(t) => setPrReps(t.replace(/\D/g, ''))}
                      placeholder="Total Reps (e.g. 40)"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                      style={[styles.input, styles.halfInput]}
                    />
                    <TextInput
                      value={prWeight}
                      onChangeText={(t) => setPrWeight(t.replace(/[^0-9.]/g, ''))}
                      placeholder="Extra kg (optional)"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="decimal-pad"
                      style={[styles.input, styles.halfInput]}
                    />
                  </View>
                ) : (
                  <View style={styles.weightRepsRow}>
                    <TextInput
                      value={prWeight}
                      onChangeText={(t) => setPrWeight(t.replace(/[^0-9.]/g, ''))}
                      placeholder="Weight (kg)"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="decimal-pad"
                      style={[styles.input, styles.halfInput]}
                    />
                    <TextInput
                      value={prReps}
                      onChangeText={(t) => setPrReps(t.replace(/\D/g, ''))}
                      placeholder="Reps"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                      style={[styles.input, styles.halfInput]}
                    />
                  </View>
                )
              ) : prCategoryFilter !== null && prEquipmentFilter !== null ? (
                <Text style={styles.stepHint}>
                  Step 3: Tap an exercise above to enter your PR.
                </Text>
              ) : null}

              <View style={styles.modalBtns}>
                <AppButton
                  title="Save Raw PR"
                  onPress={() => void handleSaveRawPr()}
                  loading={savingPr}
                  disabled={!selectedExercise}
                />
                <AppButton
                  title="Cancel"
                  onPress={() => setPrModalOpen(false)}
                  variant="secondary"
                  disabled={savingPr}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  backText: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
  },
  addPrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  addPrBtnText: {
    ...Typography.caption,
    color: Colors.accentTextOn,
    fontWeight: '800',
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
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: Colors.accent,
  },
  modeTabText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: Colors.accentTextOn,
  },
  filterRow: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  filterChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  eqTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  eqTab: {
    flexGrow: 1,
    minWidth: 74,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  eqTabActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.accentBorder,
  },
  eqTabText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  eqTabTextActive: {
    color: Colors.accent,
    fontWeight: '700',
  },
  liftChip: {
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  liftChipActive: {
    borderColor: Colors.accentBorder,
    backgroundColor: Colors.accentMuted,
  },
  liftChipText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  liftChipTextActive: {
    color: Colors.accent,
    fontWeight: '700',
  },
  challengeCard: {
    gap: Spacing.md,
  },
  challengeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  challengeTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  challengeSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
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
  progressLabel: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  listCard: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  rankRowMe: {
    borderColor: Colors.accentBorder,
    backgroundColor: Colors.accentMuted,
  },
  rankLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rankBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankGold: {
    backgroundColor: Colors.warningMuted,
  },
  rankNum: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '800',
  },
  rankInfo: {
    flex: 1,
    gap: 2,
  },
  rankName: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  rankMeta: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  prRight: {
    alignItems: 'flex-end',
  },
  pointsText: {
    ...Typography.h3,
    color: Colors.accent,
  },
  e1rmText: {
    ...Typography.caption,
    fontSize: 10,
    color: Colors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.74)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '86%',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
  },
  modalScrollContent: {
    gap: Spacing.sm + 2,
    paddingBottom: Spacing.sm,
  },
  exerciseWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  stepHint: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  modalTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  modalSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  fieldLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  input: {
    minHeight: 46,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    color: Colors.textPrimary,
    ...Typography.body,
  },
  weightRepsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfInput: {
    flex: 1,
  },
  modalBtns: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});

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
  getEquipmentLabel,
  getMonthlyWorkoutsCount,
  getMuscleGroupLabel,
  MUSCLE_GROUPS,
  rankLeaderboardByPr,
  RAW_PR_PRESET_LIFTS,
} from '@/utils/fitness';
import { getPlanLevelLabel } from '@/utils/subscription';

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState<'pr' | 'consistency'>('pr');
  const [muscleFilter, setMuscleFilter] = useState<'all' | MuscleGroup>('all');
  const [equipmentFilter, setEquipmentFilter] = useState<'all' | RawPrEquipment>('all');
  const [liftFilter, setLiftFilter] = useState<string>('all');

  // Log Raw PR modal (Barbell & Dumbbell only)
  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prEquipment, setPrEquipment] = useState<RawPrEquipment>('barbell');
  const [prMuscle, setPrMuscle] = useState<MuscleGroup>('chest');
  const [prExerciseName, setPrExerciseName] = useState('Bench Press');
  const [prWeight, setPrWeight] = useState('');
  const [prReps, setPrReps] = useState('1');
  const [savingPr, setSavingPr] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    try {
      const rows = await fetchLeaderboardEntries(profile, user?.uid);
      setEntries(rows);
    } finally {
      setLoading(false);
    }
  }, [profile, user?.uid]);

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

  const availableLiftChips = useMemo(() => {
    const names = new Set<string>(RAW_PR_PRESET_LIFTS);
    for (const entry of entries) {
      for (const pr of Object.values(entry.personalRecords || {})) {
        if (pr.exerciseName) names.add(pr.exerciseName);
      }
    }
    return ['all', ...Array.from(names).slice(0, 12)];
  }, [entries]);

  const prRankings = useMemo(
    () =>
      rankLeaderboardByPr(entries, {
        muscleFilter,
        equipmentFilter,
        liftFilter,
      }),
    [entries, equipmentFilter, liftFilter, muscleFilter]
  );

  const handleSaveRawPr = async () => {
    if (!user?.uid) return;
    setSavingPr(true);
    try {
      const saved = await saveRawPersonalRecord(user.uid, profile, {
        exerciseName: prExerciseName,
        equipment: prEquipment,
        muscleGroup: prMuscle,
        weight: Number(prWeight),
        reps: Number(prReps) || 1,
      });
      void refreshProfile(true);
      await loadLeaderboard();
      setPrModalOpen(false);
      setPrWeight('');
      setPrReps('1');
      Alert.alert(
        'Raw PR Logged! 🏆',
        `${saved.exerciseName} (${getEquipmentLabel(saved.equipment)}): ${saved.maxWeight} kg × ${saved.maxReps}`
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

        <Pressable onPress={() => setPrModalOpen(true)} style={styles.addPrBtn}>
          <Ionicons name="add-circle" size={16} color={Colors.accentTextOn} />
          <Text style={styles.addPrBtnText}>Log Raw PR</Text>
        </Pressable>
      </View>

      <View style={styles.header}>
        <Text style={styles.overline}>Barbell & Dumbbell Only</Text>
        <Text style={styles.title}>PR Leaderboard</Text>
        <Text style={styles.subtitle}>
          Rankings compare raw free-weight lifts only. Machine weights are excluded.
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
          {/* Muscle Category Bar */}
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
                  onPress={() => setMuscleFilter(cat)}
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

          {/* Equipment Filter Bar (Raw Barbell / Dumbbell Only) */}
          <View style={styles.eqTabs}>
            {(
              [
                { key: 'all', label: 'All Raw' },
                { key: 'barbell', label: 'Barbell' },
                { key: 'dumbbell', label: 'Dumbbell' },
              ] as const
            ).map((eq) => {
              const active = equipmentFilter === eq.key;
              return (
                <Pressable
                  key={eq.key}
                  onPress={() => setEquipmentFilter(eq.key)}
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

          {/* Specific Lift Filter Chips */}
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

          {prRankings.length === 0 ? (
            <EmptyState
              icon="barbell-outline"
              title="No Raw PRs in This Filter"
              message="Log a raw Barbell or Dumbbell lift using Log Raw PR above or inside any Workout."
              actionLabel="Log Raw PR"
              onAction={() => setPrModalOpen(true)}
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
                        {row.bestPr.maxWeight} kg × {row.bestPr.maxReps}
                      </Text>
                      <Text style={styles.e1rmText}>
                        1RM ~{row.bestPr.estimated1RM}kg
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

      {/* Log Raw PR Modal (Barbell / Dumbbell Only) */}
      <Modal
        visible={prModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!savingPr) setPrModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Log Raw PR (Barbell / Dumbbell)</Text>
            <Text style={styles.modalSub}>
              Machine & cable weights are not permitted. Only raw Barbell or Dumbbell lifts count.
            </Text>

            <Text style={styles.fieldLabel}>Equipment</Text>
            <View style={styles.eqTabs}>
              {(['barbell', 'dumbbell'] as RawPrEquipment[]).map((eq) => (
                <Pressable
                  key={eq}
                  onPress={() => setPrEquipment(eq)}
                  style={[styles.eqTab, prEquipment === eq && styles.eqTabActive]}
                >
                  <Text
                    style={[
                      styles.eqTabText,
                      prEquipment === eq && styles.eqTabTextActive,
                    ]}
                  >
                    {eq === 'barbell' ? 'Barbell' : 'Dumbbell'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Muscle Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {MUSCLE_GROUPS.map((m) => (
                <Pressable
                  key={m.key}
                  onPress={() => setPrMuscle(m.key)}
                  style={[
                    styles.filterChip,
                    prMuscle === m.key && styles.filterChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      prMuscle === m.key && styles.filterChipTextActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.fieldLabel}>Quick Lift Preset</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {RAW_PR_PRESET_LIFTS.map((lift) => (
                <Pressable
                  key={lift}
                  onPress={() => setPrExerciseName(lift)}
                  style={[
                    styles.liftChip,
                    prExerciseName === lift && styles.liftChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.liftChipText,
                      prExerciseName === lift && styles.liftChipTextActive,
                    ]}
                  >
                    {lift}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={prExerciseName}
              onChangeText={setPrExerciseName}
              placeholder="Lift name (e.g. Bench Press)"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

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

            <View style={styles.modalBtns}>
              <AppButton
                title="Save Raw PR"
                onPress={() => void handleSaveRawPr()}
                loading={savingPr}
              />
              <AppButton
                title="Cancel"
                onPress={() => setPrModalOpen(false)}
                variant="secondary"
                disabled={savingPr}
              />
            </View>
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
    gap: Spacing.xs,
  },
  eqTab: {
    flex: 1,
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
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.sm + 2,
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

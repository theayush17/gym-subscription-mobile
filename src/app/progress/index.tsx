import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import {
  addBodyMeasurementEntry,
  submitWeeklyCheckIn,
  updateUserMetrics,
} from '@/services/firestore';
import { getBmiCategoryLabel } from '@/utils/bmi';
import { getFriendlyErrorMessage } from '@/utils/errors';

type ProgressPhotoItem = {
  id: string;
  date: string;
  pose: 'Front' | 'Side' | 'Back';
  uri: string;
  note?: string;
};

const PHOTO_STORAGE_KEY_PREFIX = 'gym_progress_photos_';

export default function ProgressHubScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  // Weight quick log
  const [weightInput, setWeightInput] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);

  // Body measurements
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [arms, setArms] = useState('');
  const [thighs, setThighs] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [savingMeas, setSavingMeas] = useState(false);

  // Weekly Check-in
  const [energy, setEnergy] = useState(4);
  const [sleepHours, setSleepHours] = useState('7.5');
  const [soreness, setSoreness] = useState(2);
  const [dietAdherence, setDietAdherence] = useState('85');
  const [checkInNotes, setCheckInNotes] = useState('');
  const [savingCheckIn, setSavingCheckIn] = useState(false);

  // Private Progress Photos (local-only on user device)
  const [photos, setPhotos] = useState<ProgressPhotoItem[]>([]);
  const [photoPose, setPhotoPose] = useState<'Front' | 'Side' | 'Back'>('Front');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoNote, setPhotoNote] = useState('');

  const storageKey = user?.uid ? `${PHOTO_STORAGE_KEY_PREFIX}${user.uid}` : '';

  useEffect(() => {
    if (!storageKey) return;
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as ProgressPhotoItem[];
        if (Array.isArray(parsed)) setPhotos(parsed);
      })
      .catch(() => {
        // Ignore storage read failure
      });
    return () => {
      active = false;
    };
  }, [storageKey]);

  const persistPhotos = async (next: ProgressPhotoItem[]) => {
    setPhotos(next);
    if (!storageKey) return;
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Non-fatal
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogWeight = async () => {
    if (!user?.uid) return;
    const w = Number(weightInput);
    if (!Number.isFinite(w) || w < 20 || w > 300) {
      Alert.alert('Invalid Weight', 'Enter a valid weight between 20 and 300 kg.');
      return;
    }
    setSavingWeight(true);
    try {
      await updateUserMetrics(user.uid, profile, { weight: w });
      void refreshProfile(true);
      setWeightInput('');
      Alert.alert('Saved', 'Weight & BMI trend updated.');
    } catch (error) {
      Alert.alert('Save Failed', getFriendlyErrorMessage(error, 'Could not save weight.'));
    } finally {
      setSavingWeight(false);
    }
  };

  const handleSaveMeasurement = async () => {
    if (!user?.uid) return;
    const entry = {
      waist: waist ? Number(waist) : undefined,
      chest: chest ? Number(chest) : undefined,
      arms: arms ? Number(arms) : undefined,
      thighs: thighs ? Number(thighs) : undefined,
      bodyFat: bodyFat ? Number(bodyFat) : undefined,
    };
    if (
      !entry.waist &&
      !entry.chest &&
      !entry.arms &&
      !entry.thighs &&
      !entry.bodyFat
    ) {
      Alert.alert('Missing Values', 'Enter at least one measurement.');
      return;
    }
    setSavingMeas(true);
    try {
      await addBodyMeasurementEntry(user.uid, profile, entry);
      void refreshProfile(true);
      setWaist('');
      setChest('');
      setArms('');
      setThighs('');
      setBodyFat('');
      Alert.alert('Saved', 'Body measurements recorded.');
    } catch (error) {
      Alert.alert('Error', getFriendlyErrorMessage(error, 'Could not save measurements.'));
    } finally {
      setSavingMeas(false);
    }
  };

  const handleSubmitCheckIn = async () => {
    if (!user?.uid) return;
    setSavingCheckIn(true);
    try {
      await submitWeeklyCheckIn(user.uid, profile, {
        energy,
        sleepHours: Number(sleepHours) || 7,
        soreness,
        dietAdherence: Math.min(100, Math.max(0, Number(dietAdherence) || 80)),
        notes: checkInNotes.trim(),
      });
      void refreshProfile(true);
      setCheckInNotes('');
      Alert.alert('Check-In Sent', 'Your weekly check-in is now visible to your trainer.');
    } catch (error) {
      Alert.alert('Error', getFriendlyErrorMessage(error, 'Could not submit check-in.'));
    } finally {
      setSavingCheckIn(false);
    }
  };

  const handleAddPhotoEntry = async () => {
    const uri = photoUrlInput.trim();
    if (!uri) {
      Alert.alert(
        'Photo URI Required',
        'Paste a local file URI or image URL to add to your private timeline.'
      );
      return;
    }
    const next: ProgressPhotoItem[] = [
      {
        id: `ph_${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        pose: photoPose,
        uri,
        note: photoNote.trim() || undefined,
      },
      ...photos,
    ].slice(0, 30);
    await persistPhotos(next);
    setPhotoUrlInput('');
    setPhotoNote('');
  };

  const handleWebFilePick = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const next: ProgressPhotoItem[] = [
          {
            id: `ph_${Date.now()}`,
            date: new Date().toISOString().slice(0, 10),
            pose: photoPose,
            uri: reader.result,
            note: photoNote.trim() || undefined,
          },
          ...photos,
        ].slice(0, 20);
        void persistPhotos(next);
        setPhotoNote('');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const rawHistory = profile?.weightHistory || [];
  const weightHistory =
    rawHistory.length > 0
      ? rawHistory.slice(-10)
      : profile?.weight
      ? [
          {
            date: new Date().toISOString().slice(0, 10),
            weight: profile.weight,
            bmi: profile.bmi || 0,
          },
        ]
      : [];

  const minW = Math.min(...weightHistory.map((w) => w.weight), 40);
  const maxW = Math.max(...weightHistory.map((w) => w.weight), minW + 5);

  const prs = useMemo(
    () =>
      Object.values(profile?.personalRecords || {}).sort(
        (a, b) => b.estimated1RM - a.estimated1RM
      ),
    [profile?.personalRecords]
  );

  const posePhotos = photos.filter((p) => p.pose === photoPose);
  const firstPosePhoto = posePhotos[posePhotos.length - 1];
  const latestPosePhoto = posePhotos[0];

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.overline}>Transformation</Text>
        <Text style={styles.title}>Progress Hub</Text>
        <Text style={styles.subtitle}>
          Track weight trends, body measurements, PRs, private photos, and weekly trainer check-ins.
        </Text>
      </View>

      {/* Weight & BMI Trend Graph */}
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Weight & BMI Trend</Text>
          <Badge
            label={getBmiCategoryLabel(profile?.bmiCategory)}
            tone="accent"
          />
        </View>

        {weightHistory.length === 0 ? (
          <Text style={styles.emptyText}>Log your weight below to start your trend chart.</Text>
        ) : (
          <View style={styles.chartWrap}>
            {weightHistory.map((point) => {
              const ratio = maxW === minW ? 0.6 : (point.weight - minW) / (maxW - minW);
              const barHeight = Math.round(28 + ratio * 72);
              return (
                <View key={point.date} style={styles.chartCol}>
                  <Text style={styles.chartVal}>{point.weight}</Text>
                  <View style={styles.chartTrack}>
                    <View style={[styles.chartBar, { height: barHeight }]} />
                  </View>
                  <Text style={styles.chartDate}>{point.date.slice(5)}</Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.inlineForm}>
          <TextInput
            value={weightInput}
            onChangeText={(t) => setWeightInput(t.replace(/[^0-9.]/g, ''))}
            placeholder="Today's weight (kg)"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.inlineInput}
          />
          <AppButton
            title="Log"
            onPress={() => void handleLogWeight()}
            loading={savingWeight}
            style={styles.inlineBtn}
          />
        </View>
      </Card>

      {/* Personal Records */}
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Personal Records (PRs)</Text>
          <Text style={styles.metaText}>{prs.length} tracked</Text>
        </View>
        {prs.length === 0 ? (
          <Text style={styles.emptyText}>
            Log sets & weights inside any Workout to automatically unlock PRs.
          </Text>
        ) : (
          <View style={styles.prList}>
            {prs.slice(0, 6).map((pr) => (
              <View key={pr.exerciseName} style={styles.prRow}>
                <View style={styles.prInfo}>
                  <Text style={styles.prName}>{pr.exerciseName}</Text>
                  <Text style={styles.prSub}>
                    Est. 1RM: {pr.estimated1RM} kg • {pr.achievedAt.slice(0, 10)}
                  </Text>
                </View>
                <Badge label={`${pr.maxWeight} kg × ${pr.maxReps}`} tone="accent" />
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Body Measurements */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Body Measurements (cm / %)</Text>
        <View style={styles.measGrid}>
          <TextInput
            value={waist}
            onChangeText={(t) => setWaist(t.replace(/[^0-9.]/g, ''))}
            placeholder="Waist cm"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
          <TextInput
            value={chest}
            onChangeText={(t) => setChest(t.replace(/[^0-9.]/g, ''))}
            placeholder="Chest cm"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
          <TextInput
            value={arms}
            onChangeText={(t) => setArms(t.replace(/[^0-9.]/g, ''))}
            placeholder="Arms cm"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
          <TextInput
            value={thighs}
            onChangeText={(t) => setThighs(t.replace(/[^0-9.]/g, ''))}
            placeholder="Thighs cm"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
          <TextInput
            value={bodyFat}
            onChangeText={(t) => setBodyFat(t.replace(/[^0-9.]/g, ''))}
            placeholder="Body Fat %"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
        </View>
        <AppButton
          title="Save Measurements"
          onPress={() => void handleSaveMeasurement()}
          loading={savingMeas}
          variant="secondary"
        />

        {(profile?.measurements || []).slice(0, 3).map((m) => (
          <View key={m.id} style={styles.historyItem}>
            <Text style={styles.historyDate}>{m.date}</Text>
            <Text style={styles.historyDetail}>
              {[
                m.waist ? `Waist ${m.waist}cm` : null,
                m.chest ? `Chest ${m.chest}cm` : null,
                m.arms ? `Arms ${m.arms}cm` : null,
                m.thighs ? `Thighs ${m.thighs}cm` : null,
                m.bodyFat ? `BF ${m.bodyFat}%` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </Text>
          </View>
        ))}
      </Card>

      {/* Private Progress Photos */}
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Private Progress Photos</Text>
          <Badge label="Device Only" tone="info" />
        </View>
        <Text style={styles.emptyText}>
          Stored privately on your device for side-by-side comparison.
        </Text>

        <View style={styles.poseRow}>
          {(['Front', 'Side', 'Back'] as const).map((pose) => (
            <Pressable
              key={pose}
              onPress={() => setPhotoPose(pose)}
              style={[styles.poseChip, photoPose === pose && styles.poseChipActive]}
            >
              <Text
                style={[
                  styles.poseText,
                  photoPose === pose && styles.poseTextActive,
                ]}
              >
                {pose}
              </Text>
            </Pressable>
          ))}
        </View>

        {posePhotos.length >= 2 ? (
          <View style={styles.compareGrid}>
            <View style={styles.compareBox}>
              <Text style={styles.compareLabel}>Before ({firstPosePhoto.date})</Text>
              <Image source={{ uri: firstPosePhoto.uri }} style={styles.compareImg} />
            </View>
            <View style={styles.compareBox}>
              <Text style={styles.compareLabel}>Latest ({latestPosePhoto.date})</Text>
              <Image source={{ uri: latestPosePhoto.uri }} style={styles.compareImg} />
            </View>
          </View>
        ) : latestPosePhoto ? (
          <View style={styles.compareBox}>
            <Text style={styles.compareLabel}>
              Latest {photoPose} ({latestPosePhoto.date})
            </Text>
            <Image source={{ uri: latestPosePhoto.uri }} style={styles.compareImg} />
          </View>
        ) : null}

        <AppInput
          label="Note (optional)"
          value={photoNote}
          onChangeText={setPhotoNote}
          placeholder="Week 1 morning check"
        />

        {Platform.OS === 'web' ? (
          <AppButton
            title={`Upload ${photoPose} Photo`}
            onPress={handleWebFilePick}
            variant="secondary"
          />
        ) : (
          <View style={styles.inlineForm}>
            <TextInput
              value={photoUrlInput}
              onChangeText={setPhotoUrlInput}
              placeholder="Paste image file:// or https:// URI"
              placeholderTextColor={Colors.textMuted}
              style={styles.inlineInput}
            />
            <AppButton
              title="Add"
              onPress={() => void handleAddPhotoEntry()}
              variant="secondary"
              style={styles.inlineBtn}
            />
          </View>
        )}
      </Card>

      {/* Weekly Trainer Check-In */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Weekly Trainer Check-In</Text>
        <Text style={styles.emptyText}>
          Shared with your trainer so they can adjust your routine & diet.
        </Text>

        <Text style={styles.fieldLabel}>Energy Level (1–5)</Text>
        <View style={styles.poseRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => setEnergy(n)}
              style={[styles.poseChip, energy === n && styles.poseChipActive]}
            >
              <Text style={[styles.poseText, energy === n && styles.poseTextActive]}>
                {n}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Muscle Soreness (1–5)</Text>
        <View style={styles.poseRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => setSoreness(n)}
              style={[styles.poseChip, soreness === n && styles.poseChipActive]}
            >
              <Text
                style={[styles.poseText, soreness === n && styles.poseTextActive]}
              >
                {n}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.measGrid}>
          <TextInput
            value={sleepHours}
            onChangeText={(t) => setSleepHours(t.replace(/[^0-9.]/g, ''))}
            placeholder="Avg sleep (hrs)"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            style={styles.measInput}
          />
          <TextInput
            value={dietAdherence}
            onChangeText={(t) => setDietAdherence(t.replace(/\D/g, ''))}
            placeholder="Diet adherence %"
            placeholderTextColor={Colors.textMuted}
            keyboardType="number-pad"
            style={styles.measInput}
          />
        </View>

        <AppInput
          label="Notes for Trainer"
          value={checkInNotes}
          onChangeText={setCheckInNotes}
          placeholder="How did your workouts and meals feel this week?"
          multiline
        />

        <AppButton
          title="Submit Weekly Check-In"
          onPress={() => void handleSubmitCheckIn()}
          loading={savingCheckIn}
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
  subtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  card: {
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  metaText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: Spacing.sm,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  chartVal: {
    ...Typography.caption,
    fontSize: 10,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  chartTrack: {
    width: '100%',
    height: 104,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.sm,
    paddingBottom: 4,
  },
  chartBar: {
    width: 14,
    borderRadius: 7,
    backgroundColor: Colors.accent,
  },
  chartDate: {
    ...Typography.caption,
    fontSize: 10,
    color: Colors.textMuted,
  },
  inlineForm: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
    minHeight: 46,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    color: Colors.textPrimary,
    ...Typography.body,
  },
  inlineBtn: {
    minWidth: 84,
  },
  prList: {
    gap: Spacing.sm,
  },
  prRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    padding: Spacing.md,
    borderRadius: Radius.md,
    gap: Spacing.sm,
  },
  prInfo: {
    flex: 1,
    gap: 2,
  },
  prName: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  prSub: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  measGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  measInput: {
    width: '48%',
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    color: Colors.textPrimary,
    ...Typography.caption,
  },
  historyItem: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.sm,
    gap: 2,
  },
  historyDate: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
  historyDetail: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  poseRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  poseChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  poseChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  poseText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  poseTextActive: {
    color: Colors.accentTextOn,
  },
  compareGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  compareBox: {
    flex: 1,
    gap: 4,
  },
  compareLabel: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  compareImg: {
    width: '100%',
    height: 150,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
  },
  fieldLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});

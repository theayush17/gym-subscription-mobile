import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import {
  buildDemoContentCatalog,
  buildDemoContentSignature,
} from '@/constants/demoContent';

import { sendOtpEmail, sendUnsubscribeEmail } from '@/services/api';
import { getFirebaseDb } from '@/services/firebase';
import type {
  BmiCategory,
  BodyMeasurementEntry,
  ContentItem,
  ContentType,
  DailyLog,
  DietPreference,
  FitnessGoal,
  LeaderboardEntry,
  MuscleGroup,
  NotificationPrefs,
  PersonalRecord,
  PrMetricType,
  RawPrEquipment,
  TransactionRecord,
  UserProfile,
  UserSubscription,
  WeeklyCheckIn,
  WorkoutExerciseLog,
  WorkoutLogEntry,
} from '@/types/models';
import { calculateBmi, getBmiCategory } from '@/utils/bmi';
import {
  classifyExercise,
  computeNextStreak,
  estimate1RM,
  evaluateWorkoutAndPrs,
  getLocalDateKey,
  getMonthlyWorkoutsCount,
  getTodayDailyLog,
  isMachineExerciseName,
  normalizeExerciseKey,
} from '@/utils/fitness';
import { buildSubscriptionUpdate, isContentVisible } from '@/utils/subscription';

export async function fetchUserProfile(
  uid: string,
  forceServer = true
): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', uid);

  let snapshot;
  if (forceServer) {
    try {
      snapshot = await getDocFromServer(userRef);
    } catch {
      snapshot = await getDoc(userRef);
    }
  } else {
    snapshot = await getDoc(userRef);
  }

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as UserProfile;
}

export type ProfileMetricsUpdate = {
  phoneNumber?: string;
  weight?: number;
  height?: number;
};

export async function updateUserMetrics(
  uid: string,
  currentProfile: UserProfile | null,
  patch: ProfileMetricsUpdate
): Promise<void> {
  const db = getFirebaseDb();
  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (patch.phoneNumber !== undefined) {
    updates.phoneNumber = patch.phoneNumber.trim();
  }

  const nextWeight = patch.weight ?? currentProfile?.weight ?? 0;
  const nextHeight = patch.height ?? currentProfile?.height ?? 0;

  if (patch.weight !== undefined) {
    updates.weight = patch.weight;
  }

  if (patch.height !== undefined) {
    updates.height = patch.height;
  }

  if (patch.weight !== undefined || patch.height !== undefined) {
    const newBmi = calculateBmi(nextWeight, nextHeight);
    updates.bmi = newBmi;
    updates.bmiCategory = getBmiCategory(newBmi);

    if (nextWeight > 0) {
      const todayKey = getLocalDateKey();
      const existingHistory = [...(currentProfile?.weightHistory || [])].filter(
        (entry) => entry.date !== todayKey
      );
      existingHistory.push({
        date: todayKey,
        weight: nextWeight,
        bmi: newBmi,
      });
      existingHistory.sort((a, b) => a.date.localeCompare(b.date));
      updates.weightHistory = existingHistory.slice(-60);
    }
  }

  await updateDoc(doc(db, 'users', uid), updates);
}

async function syncLeaderboardBestEffort(
  uid: string,
  profile: UserProfile,
  nextStreak: number,
  nextDailyLogs: Record<string, DailyLog>,
  nextPersonalRecords?: Record<string, PersonalRecord>
): Promise<void> {
  try {
    const db = getFirebaseDb();
    const updatedProfile: UserProfile = {
      ...profile,
      streak: nextStreak,
      dailyLogs: nextDailyLogs,
      personalRecords: nextPersonalRecords ?? profile.personalRecords,
    };
    const monthlyWorkouts = getMonthlyWorkoutsCount(updatedProfile);
    const monthlyPoints = monthlyWorkouts * 20 + nextStreak * 10;

    await setDoc(
      doc(db, 'leaderboard', uid),
      {
        uid,
        name: profile.name || profile.email?.split('@')[0] || 'Member',
        photoUrl: profile.photoUrl || '',
        streak: nextStreak,
        monthlyWorkouts,
        monthlyPoints,
        planLevel: profile.subscription?.planLevel || 1,
        personalRecords: updatedProfile.personalRecords || {},
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Non-fatal if leaderboard rules have not been deployed yet
  }
}

export async function updateUserProfilePhoto(
  uid: string,
  currentProfile: UserProfile | null,
  photoUrl: string
): Promise<void> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      photoUrl,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  if (currentProfile) {
    await syncLeaderboardBestEffort(
      uid,
      { ...currentProfile, photoUrl },
      currentProfile.streak || 0,
      currentProfile.dailyLogs || {}
    );
  }
}

export async function saveDailyLogPatch(
  uid: string,
  currentProfile: UserProfile | null,
  patch: Partial<DailyLog>
): Promise<DailyLog> {
  const db = getFirebaseDb();
  const todayKey = getLocalDateKey();
  const currentDayLog = getTodayDailyLog(currentProfile, todayKey);
  const nextDayLog: DailyLog = {
    ...currentDayLog,
    ...patch,
    date: todayKey,
    updatedAt: new Date().toISOString(),
  };

  const nextDailyLogs = {
    ...(currentProfile?.dailyLogs || {}),
    [todayKey]: nextDayLog,
  };

  const hasActivity =
    nextDayLog.waterGlasses > 0 ||
    nextDayLog.stepsCount > 0 ||
    nextDayLog.sleepHours > 0 ||
    nextDayLog.completedContentIds.length > 0 ||
    nextDayLog.eatenMeals.length > 0;

  const nextStreak = hasActivity
    ? computeNextStreak(currentProfile?.streak, currentProfile?.lastActiveDate, todayKey)
    : currentProfile?.streak || 0;

  const updates: Record<string, unknown> = {
    dailyLogs: nextDailyLogs,
    updatedAt: new Date().toISOString(),
  };

  if (hasActivity) {
    updates.streak = nextStreak;
    updates.lastActiveDate = todayKey;
  }

  await updateDoc(doc(db, 'users', uid), updates);

  if (currentProfile && hasActivity) {
    void syncLeaderboardBestEffort(uid, currentProfile, nextStreak, nextDailyLogs);
  }

  return nextDayLog;
}

export async function toggleContentCompletion(
  uid: string,
  currentProfile: UserProfile | null,
  contentId: string
): Promise<{ completed: boolean; streak: number }> {
  const todayKey = getLocalDateKey();
  const currentDayLog = getTodayDailyLog(currentProfile, todayKey);
  const alreadyDone = currentDayLog.completedContentIds.includes(contentId);
  const completedContentIds = alreadyDone
    ? currentDayLog.completedContentIds.filter((id) => id !== contentId)
    : [...currentDayLog.completedContentIds, contentId];

  const db = getFirebaseDb();
  const nextDayLog: DailyLog = {
    ...currentDayLog,
    completedContentIds,
    updatedAt: new Date().toISOString(),
  };
  const nextDailyLogs = {
    ...(currentProfile?.dailyLogs || {}),
    [todayKey]: nextDayLog,
  };

  const nextStreak =
    !alreadyDone || completedContentIds.length > 0
      ? computeNextStreak(currentProfile?.streak, currentProfile?.lastActiveDate, todayKey)
      : currentProfile?.streak || 0;

  const updates: Record<string, unknown> = {
    dailyLogs: nextDailyLogs,
    updatedAt: new Date().toISOString(),
  };

  if (!alreadyDone) {
    updates.streak = nextStreak;
    updates.lastActiveDate = todayKey;
  }

  await updateDoc(doc(db, 'users', uid), updates);

  if (currentProfile) {
    void syncLeaderboardBestEffort(uid, currentProfile, nextStreak, nextDailyLogs);
  }

  return { completed: !alreadyDone, streak: nextStreak };
}

export async function saveWorkoutSessionLog(
  uid: string,
  currentProfile: UserProfile | null,
  input: {
    contentId: string;
    title: string;
    dayNumber: number;
    exercises: WorkoutExerciseLog[];
  }
): Promise<{
  totalVolume: number;
  newPrExercises: string[];
  skippedMachineExercises: string[];
}> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const todayKey = getLocalDateKey();

  const { totalVolume, updatedPrs, newPrExercises, skippedMachineExercises } =
    evaluateWorkoutAndPrs({
      exercises: input.exercises,
      existingPrs: currentProfile?.personalRecords,
      nowIso,
    });

  const newEntry: WorkoutLogEntry = {
    id: `wlog_${Date.now()}`,
    contentId: input.contentId,
    title: input.title,
    dayNumber: input.dayNumber,
    date: todayKey,
    exercises: input.exercises,
    totalVolume,
    loggedAt: nowIso,
  };

  const nextWorkoutLogs = [newEntry, ...(currentProfile?.workoutLogs || [])].slice(0, 50);

  const currentDayLog = getTodayDailyLog(currentProfile, todayKey);
  const completedContentIds = currentDayLog.completedContentIds.includes(input.contentId)
    ? currentDayLog.completedContentIds
    : [...currentDayLog.completedContentIds, input.contentId];

  const nextDailyLogs = {
    ...(currentProfile?.dailyLogs || {}),
    [todayKey]: {
      ...currentDayLog,
      completedContentIds,
      updatedAt: nowIso,
    },
  };

  const nextStreak = computeNextStreak(
    currentProfile?.streak,
    currentProfile?.lastActiveDate,
    todayKey
  );

  await updateDoc(doc(db, 'users', uid), {
    workoutLogs: nextWorkoutLogs,
    personalRecords: updatedPrs,
    dailyLogs: nextDailyLogs,
    streak: nextStreak,
    lastActiveDate: todayKey,
    updatedAt: nowIso,
  });

  if (currentProfile) {
    void syncLeaderboardBestEffort(
      uid,
      currentProfile,
      nextStreak,
      nextDailyLogs,
      updatedPrs
    );
  }

  return { totalVolume, newPrExercises, skippedMachineExercises };
}

export async function saveRawPersonalRecord(
  uid: string,
  currentProfile: UserProfile | null,
  input: {
    exerciseName: string;
    equipment: RawPrEquipment;
    muscleGroup: MuscleGroup;
    metricType?: PrMetricType;
    weight: number;
    reps: number;
    durationSeconds?: number;
  }
): Promise<PersonalRecord> {
  const trimmedName = input.exerciseName.trim();
  if (!trimmedName) {
    throw new Error('Exercise name is required.');
  }
  if (isMachineExerciseName(trimmedName)) {
    throw new Error(
      'Machine weights are excluded from PRs. Enter a raw Barbell, Dumbbell, or Free Body exercise only.'
    );
  }

  const metricType =
    input.metricType ||
    classifyExercise(trimmedName, input.equipment, input.muscleGroup).metricType;

  const weight = Number(input.weight) || 0;
  const reps = Number(input.reps) || 0;
  const durationSeconds = Number(input.durationSeconds) || 0;

  if (metricType === 'duration' || metricType === 'weighted_duration') {
    if (durationSeconds <= 0) {
      throw new Error('Enter total plank time in seconds (e.g. 90).');
    }
    if (metricType === 'weighted_duration' && weight <= 0) {
      throw new Error('Enter added weight in kg for Weighted Plank.');
    }
  } else if (metricType === 'reps_only') {
    if (reps <= 0) {
      throw new Error('Enter total reps completed.');
    }
  } else {
    if (weight <= 0 && input.equipment !== 'bodyweight') {
      throw new Error('Enter a valid weight in kg.');
    }
    if (reps <= 0) {
      throw new Error('Enter valid reps.');
    }
  }

  const db = getFirebaseDb();
  const key = normalizeExerciseKey(trimmedName);
  const nowIso = new Date().toISOString();
  const e1rm = weight > 0 && reps > 0 ? estimate1RM(weight, reps) : 0;
  const existingPrs = { ...(currentProfile?.personalRecords || {}) };
  const prev = existingPrs[key];

  const record: PersonalRecord = {
    exerciseName: trimmedName,
    equipment: input.equipment,
    muscleGroup: input.muscleGroup,
    metricType,
    maxWeight: Math.max(weight, prev?.maxWeight || 0),
    maxReps:
      metricType === 'duration' || metricType === 'weighted_duration'
        ? 0
        : weight > (prev?.maxWeight || 0)
        ? reps
        : Math.max(reps, prev?.maxReps || 0),
    maxDurationSeconds:
      metricType === 'duration' || metricType === 'weighted_duration'
        ? Math.max(durationSeconds, prev?.maxDurationSeconds || 0)
        : prev?.maxDurationSeconds || 0,
    estimated1RM: Math.max(e1rm, prev?.estimated1RM || 0),
    achievedAt: nowIso,
  };

  const updatedPrs = {
    ...existingPrs,
    [key]: record,
  };

  await updateDoc(doc(db, 'users', uid), {
    personalRecords: updatedPrs,
    updatedAt: nowIso,
  });

  if (currentProfile) {
    void syncLeaderboardBestEffort(
      uid,
      currentProfile,
      currentProfile.streak || 0,
      currentProfile.dailyLogs || {},
      updatedPrs
    );
  }

  return record;
}

export async function updateNutritionPreferences(
  uid: string,
  patch: { fitnessGoal?: FitnessGoal; dietPreference?: DietPreference }
): Promise<void> {
  const db = getFirebaseDb();
  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (patch.fitnessGoal) updates.fitnessGoal = patch.fitnessGoal;
  if (patch.dietPreference) updates.dietPreference = patch.dietPreference;
  await updateDoc(doc(db, 'users', uid), updates);
}

export async function addBodyMeasurementEntry(
  uid: string,
  currentProfile: UserProfile | null,
  entry: Omit<BodyMeasurementEntry, 'id' | 'date'>
): Promise<void> {
  const db = getFirebaseDb();
  const nextEntry: BodyMeasurementEntry = {
    id: `meas_${Date.now()}`,
    date: getLocalDateKey(),
    ...entry,
  };
  const nextMeasurements = [nextEntry, ...(currentProfile?.measurements || [])].slice(0, 40);
  await updateDoc(doc(db, 'users', uid), {
    measurements: nextMeasurements,
    updatedAt: new Date().toISOString(),
  });
}

export async function submitWeeklyCheckIn(
  uid: string,
  currentProfile: UserProfile | null,
  checkIn: Omit<WeeklyCheckIn, 'id' | 'date'>
): Promise<void> {
  const db = getFirebaseDb();
  const nextCheckIn: WeeklyCheckIn = {
    id: `chk_${Date.now()}`,
    date: getLocalDateKey(),
    ...checkIn,
  };
  const nextList = [nextCheckIn, ...(currentProfile?.weeklyCheckIns || [])].slice(0, 24);
  await updateDoc(doc(db, 'users', uid), {
    weeklyCheckIns: nextList,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveNotificationPrefs(
  uid: string,
  prefs: NotificationPrefs
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'users', uid), {
    notificationPrefs: prefs,
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchLeaderboardEntries(
  currentProfile: UserProfile | null,
  uid?: string
): Promise<LeaderboardEntry[]> {
  const db = getFirebaseDb();
  try {
    const snapshot = await getDocs(collection(db, 'leaderboard'));
    const rows = snapshot.docs.map((d) => d.data() as LeaderboardEntry);
    if (rows.length > 0) {
      return rows.sort(
        (a, b) => b.monthlyPoints - a.monthlyPoints || b.streak - a.streak
      );
    }
  } catch {
    // Fallback below if leaderboard collection rules are not deployed yet
  }

  if (!uid || !currentProfile) return [];
  const streak = currentProfile.streak || 0;
  const monthlyWorkouts = getMonthlyWorkoutsCount(currentProfile);
  return [
    {
      uid,
      name: currentProfile.name || 'You',
      photoUrl: currentProfile.photoUrl || '',
      streak,
      monthlyWorkouts,
      monthlyPoints: monthlyWorkouts * 20 + streak * 10,
      planLevel: currentProfile.subscription?.planLevel || 1,
      personalRecords: currentProfile.personalRecords || {},
      updatedAt: new Date().toISOString(),
    },
  ];
}

export async function scheduleDowngradeSubscription(
  uid: string,
  currentSubscription: UserSubscription | undefined,
  planId: string,
  planLevel: number
): Promise<UserSubscription> {
  const db = getFirebaseDb();
  const updatedSubscription = buildSubscriptionUpdate({
    currentSubscription,
    planId,
    planLevel,
  });

  await updateDoc(doc(db, 'users', uid), {
    subscription: updatedSubscription,
    updatedAt: new Date().toISOString(),
  });

  return updatedSubscription;
}

const CONTENT_CACHE_TTL_MS = 60_000;
let cachedVisibleContent: ContentItem[] | null = null;
let cachedVisibleContentAt = 0;

export function invalidateVisibleContentCache(): void {
  cachedVisibleContent = null;
  cachedVisibleContentAt = 0;
}

export async function fetchVisibleContent(forceRefresh = false): Promise<ContentItem[]> {
  if (
    !forceRefresh &&
    cachedVisibleContent &&
    Date.now() - cachedVisibleContentAt < CONTENT_CACHE_TTL_MS
  ) {
    return cachedVisibleContent;
  }

  const db = getFirebaseDb();
  const snapshot = await getDocs(collection(db, 'content'));

  const list = snapshot.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContentItem, 'id'>),
    }))
    .filter((item) => isContentVisible(item.createdAt))
    .sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });

  cachedVisibleContent = list;
  cachedVisibleContentAt = Date.now();
  return list;
}

export async function fetchUserTransactions(uid: string): Promise<TransactionRecord[]> {
  const db = getFirebaseDb();
  const sixtyDaysAgo = new Date();
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

  const q = query(collection(db, 'transactions'), where('userId', '==', uid));
  const snapshot = await getDocs(q);

  const all: TransactionRecord[] = snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TransactionRecord, 'id'>),
  }));

  all.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const expiredDocs = all.filter((t) => new Date(t.createdAt) < sixtyDaysAgo);
  for (const record of expiredDocs) {
    try {
      await deleteDoc(doc(db, 'transactions', record.id));
    } catch {
      // Non-fatal cleanup error
    }
  }

  return all.filter((t) => new Date(t.createdAt) >= sixtyDaysAgo);
}

export async function createAndSendUnsubscribeOtp(
  uid: string,
  email: string
): Promise<{ simulated?: boolean; otp?: string }> {
  const db = getFirebaseDb();
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const existingQuery = query(
    collection(db, 'otp_verifications'),
    where('userId', '==', uid)
  );
  const existingSnapshot = await getDocs(existingQuery);
  for (const existingDoc of existingSnapshot.docs) {
    await deleteDoc(doc(db, 'otp_verifications', existingDoc.id));
  }

  await addDoc(collection(db, 'otp_verifications'), {
    userId: uid,
    otp,
    expiresAt,
    verified: false,
  });

  const apiResponse = await sendOtpEmail({ email, otp });
  return {
    simulated: apiResponse.simulated,
    otp: apiResponse.simulated ? apiResponse.otp : undefined,
  };
}

export async function verifyUnsubscribeOtpAndCancel(
  uid: string,
  email: string,
  otp: string
): Promise<void> {
  const db = getFirebaseDb();
  const otpQuery = query(
    collection(db, 'otp_verifications'),
    where('userId', '==', uid),
    where('otp', '==', otp.trim())
  );
  const snapshot = await getDocs(otpQuery);

  if (snapshot.empty) {
    throw new Error('Invalid verification code.');
  }

  const verificationDoc = snapshot.docs[0];
  const verificationData = verificationDoc.data() as { expiresAt?: string };
  if (
    !verificationData.expiresAt ||
    new Date(verificationData.expiresAt) < new Date()
  ) {
    throw new Error('Verification code has expired. Please request a new one.');
  }

  await updateDoc(doc(db, 'users', uid), {
    subscription: {
      planId: null,
      planLevel: 0,
      status: 'cancelled',
      expiry: null,
      subscriptionStartDate: null,
      renewalPlanId: null,
      renewalPlanLevel: 0,
      renewalStartDate: null,
      renewalExpiry: null,
    },
    updatedAt: new Date().toISOString(),
  });

  await deleteDoc(doc(db, 'otp_verifications', verificationDoc.id));

  // Best-effort cancellation email notification
  try {
    await sendUnsubscribeEmail({ email });
  } catch {
    // Do not block cancellation if email notification fails
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const db = getFirebaseDb();
  const snapshot = await getDocs(collection(db, 'users'));
  return snapshot.docs.map((d) => ({
    uid: d.id,
    ...(d.data() as UserProfile),
  }));
}

export type AdminContentInput = {
  title: string;
  description: string;
  content?: string;
  videoUrl?: string;
  formCues?: string;
  type: ContentType;
  planLevel: number;
  dayNumber: number;
  bmiCategory: BmiCategory;
};

export async function createContentAdmin(input: AdminContentInput): Promise<void> {
  const db = getFirebaseDb();
  await addDoc(collection(db, 'content'), {
    title: input.title.trim(),
    description: input.description.trim(),
    content: input.content?.trim() || '',
    videoUrl: input.videoUrl?.trim() || '',
    formCues: input.formCues?.trim() || '',
    type: input.type,
    planLevel: input.planLevel,
    dayNumber: input.dayNumber,
    bmiCategory: input.bmiCategory,
    createdAt: new Date().toISOString(),
  });
  invalidateVisibleContentCache();
}

export async function updateContentAdmin(
  id: string,
  input: AdminContentInput
): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(
    doc(db, 'content', id),
    {
      title: input.title.trim(),
      description: input.description.trim(),
      content: input.content?.trim() || '',
      videoUrl: input.videoUrl?.trim() || '',
      formCues: input.formCues?.trim() || '',
      type: input.type,
      planLevel: input.planLevel,
      dayNumber: input.dayNumber,
      bmiCategory: input.bmiCategory,
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );
  invalidateVisibleContentCache();
}

export async function deleteContentAdmin(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'content', id));
  invalidateVisibleContentCache();
}

export async function seedDemoContentAdmin(): Promise<{
  created: number;
  skipped: number;
}> {
  const db = getFirebaseDb();
  const snapshot = await getDocs(collection(db, 'content'));
  const existingSignatures = new Set<string>();

  for (const existingDoc of snapshot.docs) {
    const data = existingDoc.data() as Partial<ContentItem>;
    if (
      typeof data.dayNumber === 'number' &&
      typeof data.planLevel === 'number' &&
      data.bmiCategory &&
      data.type &&
      data.title
    ) {
      existingSignatures.add(
        buildDemoContentSignature({
          dayNumber: data.dayNumber,
          planLevel: data.planLevel,
          bmiCategory: data.bmiCategory,
          type: data.type,
          title: data.title,
        })
      );
    }
  }

  const catalog = buildDemoContentCatalog();
  const toInsert = catalog.filter(
    (item) => !existingSignatures.has(buildDemoContentSignature(item))
  );

  const nowIso = new Date().toISOString();
  const CHUNK_SIZE = 400;
  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = toInsert.slice(i, i + CHUNK_SIZE);
    for (const item of slice) {
      const ref = doc(collection(db, 'content'));
      batch.set(ref, {
        ...item,
        createdAt: nowIso,
      });
    }
    await batch.commit();
  }

  invalidateVisibleContentCache();

  return {
    created: toInsert.length,
    skipped: catalog.length - toInsert.length,
  };
}

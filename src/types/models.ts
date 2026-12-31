export type BmiCategory = 'underweight' | 'normal' | 'overweight';

export type FitnessGoal = 'fat_loss' | 'muscle_gain' | 'maintenance';
export type DietPreference = 'veg' | 'non_veg' | 'eggetarian';

export type DailyLog = {
  date: string;
  waterGlasses: number;
  waterGoal?: number;
  waterIntakeTimes?: string[];
  stepsCount: number;
  sleepHours: number;
  completedContentIds: string[];
  eatenMeals: string[];
  extraCalories: number;
  extraProtein: number;
  updatedAt?: string;
};

export type WorkoutSetLog = {
  weight: number;
  reps: number;
};

export type WorkoutExerciseLog = {
  name: string;
  target?: string;
  equipment?: EquipmentType;
  muscleGroup?: MuscleGroup;
  sets: WorkoutSetLog[];
};

export type WorkoutLogEntry = {
  id: string;
  contentId: string;
  title: string;
  dayNumber: number;
  date: string;
  exercises: WorkoutExerciseLog[];
  totalVolume: number;
  loggedAt: string;
};

export type EquipmentType = 'barbell' | 'dumbbell' | 'plates' | 'machine' | 'bodyweight';
export type RawPrEquipment = 'barbell' | 'dumbbell' | 'plates' | 'bodyweight';
export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'free_body';
export type PrMetricType = 'weight_reps' | 'reps_only' | 'duration' | 'weighted_duration';

export type PersonalRecord = {
  exerciseName: string;
  equipment?: RawPrEquipment;
  muscleGroup?: MuscleGroup;
  metricType?: PrMetricType;
  maxWeight: number;
  maxReps: number;
  maxDurationSeconds?: number;
  estimated1RM: number;
  achievedAt: string;
};

export type WeightHistoryEntry = {
  date: string;
  weight: number;
  bmi: number;
};

export type BodyMeasurementEntry = {
  id: string;
  date: string;
  waist?: number;
  chest?: number;
  arms?: number;
  thighs?: number;
  bodyFat?: number;
};

export type WeeklyCheckIn = {
  id: string;
  date: string;
  energy: number;
  sleepHours: number;
  soreness: number;
  dietAdherence: number;
  notes: string;
};

export type NotificationPrefs = {
  workoutReminder: boolean;
  workoutTime: string;
  mealHydrationReminder: boolean;
  waterReminderTimes?: string[];
  expiryAlert: boolean;
};

export type LeaderboardEntry = {
  uid: string;
  name: string;
  photoUrl?: string;
  streak: number;
  monthlyWorkouts: number;
  monthlyPoints: number;
  planLevel: number;
  personalRecords?: Record<string, PersonalRecord>;
  updatedAt: string;
};

export type SubscriptionState = 'no_plan' | 'active' | 'expired';

export type UserSubscription = {
  planId?: string | null;
  planLevel?: number;
  status?: string;
  expiry?: string | null;
  subscriptionStartDate?: string | null;
  renewalPlanId?: string | null;
  renewalPlanLevel?: number;
  renewalStartDate?: string | null;
  renewalExpiry?: string | null;
  autoPay?: boolean;
  razorpaySubscriptionId?: string | null;
  autopayStatus?: 'active' | 'cancelled' | 'halted' | null;
};

export type UserProfile = {
  uid?: string;
  name?: string;
  email?: string;
  photoUrl?: string;
  phoneNumber?: string;
  weight?: number;
  height?: number;
  bmi?: number;
  bmiCategory?: BmiCategory;
  role?: 'admin' | 'user';
  subscription?: UserSubscription;
  fitnessGoal?: FitnessGoal;
  dietPreference?: DietPreference;
  streak?: number;
  lastActiveDate?: string;
  dailyLogs?: Record<string, DailyLog>;
  workoutLogs?: WorkoutLogEntry[];
  personalRecords?: Record<string, PersonalRecord>;
  weightHistory?: WeightHistoryEntry[];
  measurements?: BodyMeasurementEntry[];
  weeklyCheckIns?: WeeklyCheckIn[];
  notificationPrefs?: NotificationPrefs;
  createdAt?: string;
  updatedAt?: string;
};

export type Plan = {
  id: string;
  name: string;
  price: string;
  numericPrice: number;
  durationDays: number;
  description: string;
  level: number;
  label: 'A' | 'B' | 'C';
  benefits: string[];
};

export type ContentType = 'workout' | 'diet' | 'tip';

export type ContentItem = {
  id: string;
  title: string;
  description: string;
  content?: string;
  videoUrl?: string;
  formCues?: string;
  type: ContentType;
  planLevel: number;
  dayNumber: number;
  bmiCategory: BmiCategory;
  createdAt?: string;
};

export type TransactionRecord = {
  id: string;
  userId?: string;
  planId: string;
  amount: number;
  paymentId?: string;
  subscriptionId?: string;
  autoPay?: boolean;
  status: string;
  createdAt: string;
};

export type CreateOrderRequest = {
  amount: number;
  planId: string;
  userId: string;
};

export type CreateOrderResponse = {
  order_id: string;
  amount: number;
  currency: string;
};

export type VerifyPaymentRequest = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  userId: string;
  planId: string;
};

export type VerifyPaymentResponse = {
  success: boolean;
  error?: string;
};

export type SendOtpRequest = {
  email: string;
  otp: string;
};

export type SendOtpResponse = {
  message: string;
  simulated?: boolean;
  otp?: string;
};

export type UnsubscribeRequest = {
  email: string;
};

export type UnsubscribeResponse = {
  message: string;
};

export type ReminderUserPayload = {
  name: string;
  email: string;
};

export type SendRemindersRequest = {
  users: ReminderUserPayload[];
};

export type SendRemindersResponse = {
  message: string;
};

export type CreateSubscriptionRequest = {
  planId: string;
  userId: string;
};

export type CreateSubscriptionResponse = {
  subscription_id: string;
  amount: number;
  currency: string;
};

export type VerifySubscriptionRequest = {
  razorpay_subscription_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  userId: string;
  planId: string;
};

export type CancelAutopayRequest = {
  userId: string;
  subscriptionId: string;
};

export type RazorpayPaymentSuccess = {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature?: string;
};

export type RazorpayPaymentError = {
  code?: number;
  description?: string;
  source?: string;
  step?: string;
  reason?: string;
  metadata?: {
    order_id?: string;
    payment_id?: string;
  };
};

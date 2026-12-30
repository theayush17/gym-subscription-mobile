import type {
  BmiCategory,
  ContentItem,
  ContentType,
  SubscriptionState,
  UserSubscription,
} from '@/types/models';

export const SUBSCRIPTION_DURATION_DAYS = 30;
export const CONTENT_TYPES: ContentType[] = ['workout', 'diet', 'tip'];
export const BMI_CATEGORIES: BmiCategory[] = ['underweight', 'normal', 'overweight'];

function getValidDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const parsedDate = new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

export function addSubscriptionDuration(startDate: Date): Date {
  const expiryDate = new Date(startDate);
  expiryDate.setDate(expiryDate.getDate() + SUBSCRIPTION_DURATION_DAYS);
  return expiryDate;
}

export function getEffectiveSubscription(
  subscription?: UserSubscription
): UserSubscription | undefined {
  if (!subscription) {
    return undefined;
  }

  const expiryDate = getValidDate(subscription.expiry);
  const renewalStartDate = getValidDate(subscription.renewalStartDate);
  const renewalExpiryDate = getValidDate(subscription.renewalExpiry);
  const hasQueuedRenewal =
    !!subscription.renewalPlanId &&
    !!renewalStartDate &&
    !!renewalExpiryDate &&
    renewalStartDate.getTime() <= Date.now() &&
    (!expiryDate || expiryDate.getTime() <= Date.now());

  if (!hasQueuedRenewal) {
    return subscription;
  }

  return {
    planId: subscription.renewalPlanId,
    planLevel: subscription.renewalPlanLevel,
    status: 'active',
    expiry: renewalExpiryDate.toISOString(),
    subscriptionStartDate: renewalStartDate.toISOString(),
  };
}

export function getSubscriptionState(subscription?: UserSubscription): SubscriptionState {
  const activeSubscription = getEffectiveSubscription(subscription);

  if (
    !activeSubscription?.planId ||
    activeSubscription.status !== 'active' ||
    !activeSubscription.expiry
  ) {
    return 'no_plan';
  }

  const expiryTime = new Date(activeSubscription.expiry).getTime();
  if (Number.isNaN(expiryTime) || expiryTime <= Date.now()) {
    return 'expired';
  }

  return 'active';
}

export function getSubscriptionStartDate(subscription?: UserSubscription): Date | null {
  const activeSubscription = getEffectiveSubscription(subscription);

  if (activeSubscription?.subscriptionStartDate) {
    const explicitStartDate = new Date(activeSubscription.subscriptionStartDate);
    if (!Number.isNaN(explicitStartDate.getTime())) {
      return explicitStartDate;
    }
  }

  if (activeSubscription?.expiry) {
    const expiryDate = new Date(activeSubscription.expiry);
    if (!Number.isNaN(expiryDate.getTime())) {
      const derivedStartDate = new Date(expiryDate);
      derivedStartDate.setDate(derivedStartDate.getDate() - SUBSCRIPTION_DURATION_DAYS);
      return derivedStartDate;
    }
  }

  return null;
}

export function getSubscriptionExpiryDate(subscription?: UserSubscription): Date | null {
  return getValidDate(getEffectiveSubscription(subscription)?.expiry);
}

export function getCurrentSubscriptionDay(subscription?: UserSubscription): number {
  const startDate = getSubscriptionStartDate(subscription);

  if (!startDate || getSubscriptionState(subscription) !== 'active') {
    return 0;
  }

  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const diffInMs = now.getTime() - start.getTime();
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24)) + 1;

  return Math.min(Math.max(diffInDays, 1), SUBSCRIPTION_DURATION_DAYS);
}

export function getExpiryCountdown(subscription?: UserSubscription): number {
  const activeSubscription = getEffectiveSubscription(subscription);

  if (!activeSubscription?.expiry) {
    return 0;
  }

  const expiryTime = new Date(activeSubscription.expiry).getTime();
  if (Number.isNaN(expiryTime)) {
    return 0;
  }

  const diff = expiryTime - Date.now();
  return Math.max(Math.ceil(diff / (1000 * 60 * 60 * 24)), 0);
}

export function hasPendingRenewal(subscription?: UserSubscription): boolean {
  const renewalStartDate = getValidDate(subscription?.renewalStartDate);
  const renewalExpiryDate = getValidDate(subscription?.renewalExpiry);

  return (
    !!subscription?.renewalPlanId &&
    !!renewalStartDate &&
    !!renewalExpiryDate &&
    renewalStartDate.getTime() > Date.now()
  );
}

export function canRenewSubscription(subscription?: UserSubscription): boolean {
  return (
    getSubscriptionState(subscription) === 'active' &&
    !hasPendingRenewal(subscription) &&
    getExpiryCountdown(subscription) <= 2
  );
}

export function buildSubscriptionUpdate({
  currentSubscription,
  planId,
  planLevel,
}: {
  currentSubscription?: UserSubscription;
  planId: string;
  planLevel: number;
}): UserSubscription {
  const now = new Date();
  const activeSubscription = getEffectiveSubscription(currentSubscription);
  const activeExpiryDate = getSubscriptionExpiryDate(currentSubscription);
  const activeLevel = activeSubscription?.planLevel ?? 0;

  const subscriptionState = getSubscriptionState(currentSubscription);
  const isExpired = subscriptionState !== 'active';
  const daysRemaining = getExpiryCountdown(currentSubscription);
  const withinRenewalWindow = daysRemaining <= 2;

  if (isExpired || planLevel > activeLevel || withinRenewalWindow) {
    const existingStartDate =
      activeSubscription?.subscriptionStartDate || currentSubscription?.subscriptionStartDate;
    const shouldPreserveDate = !isExpired && planLevel > activeLevel && !!existingStartDate;

    return {
      planId,
      planLevel,
      status: 'active',
      expiry: addSubscriptionDuration(now).toISOString(),
      subscriptionStartDate: shouldPreserveDate ? existingStartDate : now.toISOString(),
      renewalPlanId: '',
      renewalPlanLevel: 0,
      renewalStartDate: '',
      renewalExpiry: '',
    };
  }

  if (planLevel < activeLevel) {
    const effectiveExpiry = activeExpiryDate || now;
    return {
      ...currentSubscription,
      renewalPlanId: planId,
      renewalPlanLevel: planLevel,
      renewalStartDate: effectiveExpiry.toISOString(),
      renewalExpiry: addSubscriptionDuration(effectiveExpiry).toISOString(),
    };
  }

  return (
    currentSubscription || {
      planId: '',
      planLevel: 0,
      status: 'inactive',
      expiry: '',
      subscriptionStartDate: '',
    }
  );
}

export function getPlanLevelLabel(level: number): string {
  if (level === 1) return 'Plan A';
  if (level === 2) return 'Plan B';
  if (level === 3) return 'Plan C';
  return 'Unknown Plan';
}

export function getContentTypeLabel(type: ContentType): string {
  if (type === 'workout') return 'Workouts';
  if (type === 'diet') return 'Diet Plans';
  return 'Tips';
}

export function isContentVisible(createdAt?: string): boolean {
  if (!createdAt) return true;
  const contentDate = new Date(createdAt);
  if (Number.isNaN(contentDate.getTime())) return true;

  const expiryDate = new Date(contentDate);
  expiryDate.setDate(expiryDate.getDate() + 30);
  return Date.now() <= expiryDate.getTime();
}

export function getPublishedDays(items: ContentItem[]): number[] {
  return [
    ...new Set(
      items.filter((item) => isContentVisible(item.createdAt)).map((item) => item.dayNumber)
    ),
  ].sort((a, b) => a - b);
}

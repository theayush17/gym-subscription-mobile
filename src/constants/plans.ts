import type { Plan } from '@/types/models';

/**
 * Membership plans mirrored exactly from gym-trainer/src/lib/plans.ts
 * to keep pricing, durations, and plan levels consistent across web & mobile.
 */
export const PLANS: Plan[] = [
  {
    id: 'plan_100',
    name: 'Basic Plan',
    price: '₹100',
    numericPrice: 100,
    durationDays: 30,
    description: 'A simple starter membership for consistent training habits.',
    level: 1,
    label: 'A',
    benefits: [
      'Starter workout library',
      'General diet guidance',
      'Weekly motivation tips',
    ],
  },
  {
    id: 'plan_200',
    name: 'Pro Plan',
    price: '₹200',
    numericPrice: 200,
    durationDays: 30,
    description: 'A stronger plan for users who want better structure and progress.',
    level: 2,
    label: 'B',
    benefits: [
      'Progressive training schedule',
      'Better meal structure',
      'Recovery and form tips',
    ],
  },
  {
    id: 'plan_500',
    name: 'Premium Plan',
    price: '₹500',
    numericPrice: 500,
    durationDays: 30,
    description: 'Complete membership tier for advanced training support and full access.',
    level: 3,
    label: 'C',
    benefits: [
      'Advanced workout split',
      'Premium diet recommendations',
      'Priority fitness guidance',
    ],
  },
];

export function getPlanById(planId?: string | null): Plan | undefined {
  if (!planId) return undefined;
  return PLANS.find((plan) => plan.id === planId);
}

export function getPlanLevelFromPlanId(planId?: string | null): number {
  return getPlanById(planId)?.level ?? 0;
}

export function getPlanLabelFromLevel(level?: number): string {
  if (level === 1) return 'Plan A';
  if (level === 2) return 'Plan B';
  if (level === 3) return 'Plan C';
  return 'No Plan';
}

export function formatCurrencyINR(amount?: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '₹0';
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

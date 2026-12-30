import type { BmiCategory } from '@/types/models';

export function calculateBmi(weight: number, heightInCm: number): number {
  const heightInMeters = heightInCm / 100;

  if (!weight || !heightInMeters || weight <= 0 || heightInMeters <= 0) {
    return 0;
  }

  return Number((weight / (heightInMeters * heightInMeters)).toFixed(2));
}

export function getBmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return 'underweight';
  }

  if (bmi < 25) {
    return 'normal';
  }

  return 'overweight';
}

export function getBmiCategoryLabel(category?: BmiCategory): string {
  if (category === 'underweight') return 'Underweight';
  if (category === 'normal') return 'Normal';
  if (category === 'overweight') return 'Overweight';
  return 'Not set';
}

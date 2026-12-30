const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function isValidPassword(value: string): boolean {
  return value.length >= 6;
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function parsePositiveMetric(value: string, min = 1, max = 500): number | null {
  const num = Number(value.trim());
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return Number(num.toFixed(1));
}

export function isValidOtp(value: string): boolean {
  return /^\d{6}$/.test(value.trim());
}

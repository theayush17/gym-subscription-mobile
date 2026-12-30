import { Platform } from 'react-native';

const DEFAULT_API_BASE_URL = 'https://gym-trainer-plum.vercel.app';
const DEFAULT_TRAINER_EMAIL = 'trainer@gmail.com';

function sanitizeBaseUrl(raw?: string): string {
  const value = (raw || DEFAULT_API_BASE_URL).trim();
  return value.replace(/\/+$/, '');
}

export const AppConfig = {
  apiBaseUrl: sanitizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL),
  razorpayKeyId: (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '').trim(),
  trainerEmail: (process.env.EXPO_PUBLIC_TRAINER_EMAIL || DEFAULT_TRAINER_EMAIL).trim(),
  firebase: {
    apiKey: (process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '').trim(),
    authDomain: (process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim(),
    projectId: (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '').trim(),
    storageBucket: (process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '').trim(),
    messagingSenderId: (process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
    appId: (process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '').trim(),
  },
} as const;

export function isFirebaseConfigured(): boolean {
  const { apiKey, projectId, appId } = AppConfig.firebase;
  return (
    Boolean(apiKey) &&
    Boolean(projectId) &&
    Boolean(appId) &&
    !apiKey.startsWith('your_') &&
    !projectId.startsWith('your_')
  );
}

export function isRazorpayConfigured(): boolean {
  return (
    Boolean(AppConfig.razorpayKeyId) &&
    !AppConfig.razorpayKeyId.includes('your_key_id')
  );
}

export function isLocalhostUrlOnDevice(): boolean {
  if (Platform.OS === 'web') return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(AppConfig.apiBaseUrl);
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { AppConfig, isFirebaseConfigured } from '@/constants/config';

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firebaseDb: Firestore | null = null;

function ensureFirebaseInitialized(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env and fill in your EXPO_PUBLIC_FIREBASE_* values.'
    );
  }

  if (!firebaseApp) {
    firebaseApp =
      getApps().length > 0 ? getApp() : initializeApp(AppConfig.firebase);
  }

  if (!firebaseAuth) {
    if (Platform.OS === 'web') {
      firebaseAuth = getAuth(firebaseApp);
    } else {
      try {
        firebaseAuth = initializeAuth(firebaseApp, {
          persistence: getReactNativePersistence(AsyncStorage),
        });
      } catch {
        // Already initialized across Fast Refresh
        firebaseAuth = getAuth(firebaseApp);
      }
    }
  }

  if (!firebaseDb) {
    firebaseDb = getFirestore(firebaseApp);
  }

  return { app: firebaseApp, auth: firebaseAuth, db: firebaseDb };
}

export function getFirebaseAuth(): Auth {
  return ensureFirebaseInitialized().auth;
}

export function getFirebaseDb(): Firestore {
  return ensureFirebaseInitialized().db;
}

export function tryGetFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured()) return null;
  return ensureFirebaseInitialized().auth;
}

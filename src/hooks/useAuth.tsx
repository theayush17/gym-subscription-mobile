import { onAuthStateChanged, type User } from 'firebase/auth';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { isFirebaseConfigured } from '@/constants/config';
import { isAdminRole, isTrainerEmail } from '@/services/auth';
import { tryGetFirebaseAuth } from '@/services/firebase';
import { fetchUserProfile } from '@/services/firestore';
import type { SubscriptionState, UserProfile } from '@/types/models';
import { getSubscriptionState } from '@/utils/subscription';

type AuthContextValue = {
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  profileLoading: boolean;
  loading: boolean;
  firebaseReady: boolean;
  subscriptionState: SubscriptionState;
  isAdmin: boolean;
  refreshProfile: (silent?: boolean) => Promise<UserProfile | null>;
  patchProfileLocal: (
    updater: (prev: UserProfile | null) => UserProfile | null
  ) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_BOOTSTRAP_TIMEOUT_MS = 6000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(firebaseReady);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);

  const loadProfile = useCallback(
    async (uid: string, forceServer = true, silent = false) => {
      if (!silent) {
        setProfileLoading(true);
      }
      try {
        const nextProfile = await fetchUserProfile(uid, forceServer);
        setProfile(nextProfile);
        return nextProfile;
      } catch {
        if (!silent) {
          setProfile(null);
        }
        return null;
      } finally {
        if (!silent) {
          setProfileLoading(false);
        }
      }
    },
    []
  );

  const refreshProfile = useCallback(
    async (silent = false) => {
      const auth = tryGetFirebaseAuth();
      const uid = auth?.currentUser?.uid;
      if (!uid) {
        setProfile(null);
        setProfileLoading(false);
        return null;
      }
      return loadProfile(uid, true, silent);
    },
    [loadProfile]
  );

  const patchProfileLocal = useCallback(
    (updater: (prev: UserProfile | null) => UserProfile | null) => {
      setProfile((prev) => updater(prev));
    },
    []
  );

  useEffect(() => {
    if (!firebaseReady) {
      return;
    }

    const auth = tryGetFirebaseAuth();
    if (!auth) {
      return;
    }

    let active = true;
    const timeoutId = setTimeout(() => {
      if (!active) return;
      setAuthLoading(false);
      setProfileLoading(false);
    }, AUTH_BOOTSTRAP_TIMEOUT_MS);

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      clearTimeout(timeoutId);
      setUser(firebaseUser);
      setAuthLoading(false);

      if (!firebaseUser) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      void loadProfile(firebaseUser.uid, true);
    });

    return () => {
      active = false;
      clearTimeout(timeoutId);
      unsubscribe();
    };
  }, [firebaseReady, loadProfile]);

  const isAdmin = useMemo(
    () =>
      Boolean(user) &&
      (isAdminRole(profile?.role) || isTrainerEmail(user?.email)),
    [profile?.role, user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authLoading,
      profileLoading,
      loading: authLoading || profileLoading,
      firebaseReady,
      subscriptionState: getSubscriptionState(profile?.subscription),
      isAdmin,
      refreshProfile,
      patchProfileLocal,
    }),
    [
      authLoading,
      firebaseReady,
      isAdmin,
      patchProfileLocal,
      profile,
      profileLoading,
      refreshProfile,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

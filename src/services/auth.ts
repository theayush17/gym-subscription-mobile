import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

import { AppConfig } from '@/constants/config';
import { getFirebaseAuth, getFirebaseDb } from '@/services/firebase';
import type { UserProfile } from '@/types/models';
import { calculateBmi, getBmiCategory } from '@/utils/bmi';

export function isTrainerEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === AppConfig.trainerEmail.toLowerCase();
}

export function isAdminRole(role?: string | null): boolean {
  return role === 'admin';
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function loginAdminWithEmail(email: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);

  if (!isTrainerEmail(credential.user.email)) {
    await signOut(auth);
    throw new Error('This account is not authorized for trainer admin access.');
  }

  await setDoc(
    doc(db, 'users', credential.user.uid),
    {
      uid: credential.user.uid,
      email: credential.user.email,
      name: credential.user.email?.split('@')[0] || 'Trainer',
      role: 'admin',
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  return credential.user;
}

export type RegisterPayload = {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
  weight: number;
  height: number;
};

export async function registerMember(payload: RegisterPayload): Promise<User> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const created = await createUserWithEmailAndPassword(
    auth,
    payload.email.trim(),
    payload.password
  );
  const uid = created.user.uid;
  const bmi = calculateBmi(payload.weight, payload.height);
  const bmiCategory = getBmiCategory(bmi);

  const profileDoc: UserProfile = {
    uid,
    name: payload.name.trim(),
    email: payload.email.trim(),
    phoneNumber: payload.phoneNumber.trim(),
    weight: payload.weight,
    height: payload.height,
    bmi,
    bmiCategory,
    role: isTrainerEmail(payload.email) ? 'admin' : 'user',
    subscription: {
      planId: '',
      planLevel: 0,
      status: 'inactive',
      expiry: '',
      subscriptionStartDate: '',
    },
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', uid), profileDoc, { merge: true });
  return created.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function changeUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;

  if (!user?.email) {
    throw new Error('No authenticated email session found.');
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function logoutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

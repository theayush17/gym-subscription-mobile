/**
 * Seeds Firebase Auth + Firestore with:
 * 1. Trainer Admin account (role: 'admin')
 * 2. Complete Workouts, Diet Plans, and Tips for Basic (1), Pro (2), and Premium (3) across all 3 BMI categories
 * 3. Three Demo Member accounts (Basic, Pro, Premium) with full profiles, active 30-day plans, and sample transactions
 *
 * Usage:
 *   node scripts/seed-demo.mjs --admin-password="<pass>" --demo-password="<pass>"
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["'](.*)["']$/, '$1');
    if (!process.env[key]) process.env[key] = val;
  }
}

function parseArgs(argv) {
  const result = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq === -1) {
      result[arg.slice(2)] = 'true';
    } else {
      result[arg.slice(2, eq)] = arg.slice(eq + 1);
    }
  }
  return result;
}

function calcBmi(weight, heightCm) {
  const m = heightCm / 100;
  return Number((weight / (m * m)).toFixed(2));
}

function getBmiCategory(bmi) {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  return 'overweight';
}

function parseDemoContentFromTs() {
  // Read src/constants/demoContent.ts directly? Better: dynamically transpile via simple TS loader or import compiled?
  // Wait: Node 24 supports type-stripping or we can keep a clean JSON/TS-free helper?
  // Let's check Node 24 native TS execution or import! Actually, let's test/keep a pure JS generator here OR import via Node --experimental-strip-types if supported.
  return null;
}

loadDotEnv(path.join(rootDir, '.env'));

const args = parseArgs(process.argv.slice(2));
const mode = args.mode || 'all'; // 'all' | 'users-only' | 'content-only'
const adminEmail =
  args['admin-email'] ||
  process.env.EXPO_PUBLIC_TRAINER_EMAIL ||
  'trainer@gmail.com';
const adminPassword = args['admin-password'] || process.env.SEED_ADMIN_PASSWORD || '';
const demoPassword = args['demo-password'] || process.env.SEED_DEMO_PASSWORD || '';

if ((mode === 'all' || mode === 'content-only') && !adminPassword) {
  console.error(
    'Missing admin password. Run:\n  node scripts/seed-demo.mjs --admin-password="<ADMIN_PASS>" --demo-password="<DEMO_PASS>"'
  );
  process.exit(1);
}

if ((mode === 'all' || mode === 'users-only') && !demoPassword) {
  console.error(
    'Missing demo user password. Run:\n  node scripts/seed-demo.mjs --mode=users-only --demo-password="<DEMO_PASS>"'
  );
  process.exit(1);
}

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Firebase config missing in .env (EXPO_PUBLIC_FIREBASE_*).');
  process.exit(1);
}

// Import TS catalog natively (Node 24 strips TypeScript types natively when using .ts without enums/namespaces,
// except `@/` alias isn't resolved by Node ESM, and demoContent.ts only has `import type`!).
const { buildDemoContentCatalog, buildDemoContentSignature } = await import(
  new URL('../src/constants/demoContent.ts', import.meta.url).href
);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function signInOrRegister(email, password) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    return { user: cred.user, created: true };
  } catch (err) {
    if (err?.code === 'auth/email-already-in-use') {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      return { user: cred.user, created: false };
    }
    throw err;
  }
}

async function seedAdminAndContent() {
  console.log(`\n1) Authenticating Trainer Admin (${adminEmail})...`);
  const { user, created } = await signInOrRegister(adminEmail, adminPassword);
  console.log(
    `   Admin ${created ? 'created' : 'signed in'} (uid: ${user.uid}). Updating Firestore admin profile...`
  );

  await setDoc(
    doc(db, 'users', user.uid),
    {
      uid: user.uid,
      name: 'Head Trainer',
      email: adminEmail,
      phoneNumber: '+91 9876500001',
      weight: 76,
      height: 178,
      bmi: calcBmi(76, 178),
      bmiCategory: getBmiCategory(calcBmi(76, 178)),
      role: 'admin',
      subscription: {
        planId: 'plan_500',
        planLevel: 3,
        status: 'active',
        expiry: new Date(Date.now() + 30 * 86400000).toISOString(),
        subscriptionStartDate: new Date().toISOString(),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  console.log('2) Seeding Workouts, Diet Plans, and Tips across all plans & BMI categories...');
  const existingSnapshot = await getDocs(collection(db, 'content'));
  const existingSignatures = new Set();
  for (const d of existingSnapshot.docs) {
    const data = d.data();
    if (data.dayNumber && data.planLevel && data.bmiCategory && data.type && data.title) {
      existingSignatures.add(buildDemoContentSignature(data));
    }
  }

  const catalog = buildDemoContentCatalog();
  const toInsert = catalog.filter(
    (item) => !existingSignatures.has(buildDemoContentSignature(item))
  );

  const nowIso = new Date().toISOString();
  for (let i = 0; i < toInsert.length; i += 400) {
    const batch = writeBatch(db);
    for (const item of toInsert.slice(i, i + 400)) {
      batch.set(doc(collection(db, 'content')), {
        ...item,
        createdAt: nowIso,
      });
    }
    await batch.commit();
  }

  console.log(
    `   Content seeded: ${toInsert.length} added, ${catalog.length - toInsert.length} already present (Total catalog: ${catalog.length}).`
  );
  await signOut(auth);
}

const DEMO_MEMBERS = [
  {
    name: 'Aarav Demo (Basic)',
    email: 'basic.demo@gymtrainer.test',
    phoneNumber: '+91 9811111101',
    weight: 70,
    height: 175,
    planId: 'plan_100',
    planLevel: 1,
    amount: 100,
    daysActive: 0,
  },
  {
    name: 'Riya Demo (Pro)',
    email: 'pro.demo@gymtrainer.test',
    phoneNumber: '+91 9822222202',
    weight: 70,
    height: 175,
    planId: 'plan_200',
    planLevel: 2,
    amount: 200,
    daysActive: 1,
  },
  {
    name: 'Kabir Demo (Premium)',
    email: 'premium.demo@gymtrainer.test',
    phoneNumber: '+91 9833333303',
    weight: 70,
    height: 175,
    planId: 'plan_500',
    planLevel: 3,
    amount: 500,
    daysActive: 2,
  },
];

async function seedDemoUsers() {
  console.log('\n3) Creating/updating Demo Member accounts for Basic, Pro, and Premium...');
  for (const member of DEMO_MEMBERS) {
    const { user, created } = await signInOrRegister(member.email, demoPassword);
    const bmi = calcBmi(member.weight, member.height);
    const bmiCategory = getBmiCategory(bmi);
    const startDate = new Date(Date.now() - member.daysActive * 86400000);
    const expiryDate = new Date(startDate.getTime() + 30 * 86400000);

    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        name: member.name,
        email: member.email,
        phoneNumber: member.phoneNumber,
        weight: member.weight,
        height: member.height,
        bmi,
        bmiCategory,
        role: 'user',
        subscription: {
          planId: member.planId,
          planLevel: member.planLevel,
          status: 'active',
          subscriptionStartDate: startDate.toISOString(),
          expiry: expiryDate.toISOString(),
          renewalPlanId: '',
          renewalPlanLevel: 0,
          renewalStartDate: '',
          renewalExpiry: '',
        },
        createdAt: startDate.toISOString(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    const existingTxns = await getDocs(
      query(collection(db, 'transactions'), where('userId', '==', user.uid))
    );
    if (existingTxns.empty) {
      await addDoc(collection(db, 'transactions'), {
        userId: user.uid,
        planId: member.planId,
        amount: member.amount,
        paymentId: `pay_demo_${member.planId}_${Date.now()}`,
        status: 'success',
        createdAt: startDate.toISOString(),
      });
    }

    console.log(
      `   ${member.email} -> ${created ? 'created' : 'updated'} | Plan: ${member.planId} (Level ${member.planLevel}) | BMI: ${bmi} (${bmiCategory}) | Unlocked through Day ${member.daysActive + 1}`
    );
    await signOut(auth);
  }
}

try {
  if (mode === 'all' || mode === 'content-only') {
    await seedAdminAndContent();
  }
  if (mode === 'all' || mode === 'users-only') {
    await seedDemoUsers();
  }
  console.log('\n✅ Seeding completed successfully!');
  process.exit(0);
} catch (err) {
  console.error('\n❌ Seeding failed:', err?.code || err?.message || err);
  process.exit(1);
}

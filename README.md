# Gym Trainer — Mobile Application (React Native + Expo + TypeScript)

A native Android & iOS-compatible mobile application for the **Gym Trainer** fitness subscription platform, reusing the existing Next.js backend, Firebase Authentication, Cloud Firestore database, and Razorpay payment gateway from [`gym-trainer`](https://github.com/theayush17/gym-trainer).

---

## 1. Project Overview

- **Native Mobile UI**: Dark fitness design system (`#101114` canvas, `#191B20` cards, `#A3E635` accent) with safe-area and keyboard handling.
- **Firebase Authentication**: Email/password registration, login, forgot password, password change, logout, and persistent sessions via `AsyncStorage`.
- **Personalized Home Dashboard**: Active membership countdown, Day `X` of `30` progress, BMI & category badge, and day-wise Workouts, Diet Plans, and Fitness Tips filtered by plan level and BMI category.
- **Membership Plans**: Basic (`plan_100`, ₹100), Pro (`plan_200`, ₹200), and Premium (`plan_500`, ₹500) with immediate upgrades, renewal window rules, and scheduled next-cycle downgrades.
- **Native Razorpay Checkout**: Server-side order creation (`/api/create-order`), native `react-native-razorpay` checkout UI, and server-side HMAC-SHA256 signature verification (`/api/verify-payment`) with duplicate-submission protection.
- **Transaction History & OTP Unsubscribe**: Last 60 days of verified transactions plus OTP-verified membership cancellation (`/api/auth/send-otp` & `/api/auth/unsubscribe`).
- **Trainer Admin Console**: Protected admin overview, member directory with inactive reminder emails (`/api/admin/send-reminders`), and day-wise content CRUD.

---

## 2. Technology Stack

| Layer | Technology |
| :--- | :--- |
| Mobile Framework | React Native `0.88.2`, Expo SDK `58`, TypeScript |
| Navigation | Expo Router (`src/app/`) |
| Styling | React Native `StyleSheet` + centralized tokens (`src/constants/theme.ts`) |
| Auth & Database | Firebase JS SDK (`firebase/auth` with `AsyncStorage` persistence, `firebase/firestore`) |
| Payments | `react-native-razorpay` (`3.0.0`, New Architecture TurboModule + Old Arch compatible) |
| Backend API | Existing Next.js API routes (`https://gym-trainer-plum.vercel.app`) |
| Native Builds | Expo Continuous Native Generation (`prebuild`) + local Android Gradle (`9.4.1`) |

---

## 3. Prerequisites (Windows 11)

- **Node.js** `>= 24` and `npm`
- **JDK** `17+` (verified with JDK 26 / Gradle 9.4.1)
- **Android Studio** with **Android SDK**, **Platform-Tools (`adb`)**, and an Android Emulator or physical device (USB Debugging enabled)
- **Git**

Ensure `ANDROID_HOME` is configured on Windows (usually `C:\Users\<USER>\AppData\Local\Android\Sdk`) and `%ANDROID_HOME%\platform-tools` is on `PATH`.

---

## 4. Installation

```powershell
git clone <your-repo-url>
cd gym-subscription-mobile
npm install
```

> Always install Expo-compatible packages with `npx @expo/agent-cli install <package>` (or `npx expo install <package>`) rather than raw `npm install <pkg>` so SDK versions stay aligned.

---

## 5. Environment Variables Setup

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Populate the public values matching your existing `gym-trainer` Firebase and Razorpay project:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...

# Deployed Next.js backend URL (or your Windows LAN IP for local backend testing)
EXPO_PUBLIC_API_BASE_URL=https://gym-trainer-plum.vercel.app

# Public Razorpay Key ID ONLY (never put RAZORPAY_KEY_SECRET in the mobile app)
EXPO_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...

# Trainer admin email matching Firestore security rules
EXPO_PUBLIC_TRAINER_EMAIL=trainer@gmail.com
```

### Security Rules Note
- **Never** add `RAZORPAY_KEY_SECRET`, `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, or SMTP credentials to the mobile app or `.env`.
- `.env` is ignored by `.gitignore` and must never be committed.

---

## 6. Backend & Local LAN Testing Configuration

By default, `EXPO_PUBLIC_API_BASE_URL` targets the deployed backend (`https://gym-trainer-plum.vercel.app`).

If running the `gym-trainer` Next.js backend locally on Windows:
- **Do not** set `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000` when testing on a physical Android phone (the phone's `localhost` is the phone itself).
- Find your Windows LAN IP via `ipconfig` (e.g. `192.168.1.42`) and set:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://192.168.1.42:3000
  ```
- Ensure Windows Firewall allows inbound TCP on port `3000` on your private network.

---

## 7. Development Commands

```powershell
# TypeScript type-checking
npm run typecheck

# ESLint checks
npm run lint

# Start Metro bundler for custom dev client
npx expo start --dev-client

# Generate/refresh native android/ project from app.json + plugins/
npx expo prebuild --platform android
```

---

## 8. Razorpay Native Integration Details

`react-native-razorpay` ships native Android and iOS SDK code and **cannot run inside Expo Go**.

- **Development**: Use a custom Expo development build (`expo-dev-client`) compiled locally with Gradle.
- **Release Minification (R8/ProGuard)**: `./plugins/withAndroidReleaseSigning.js` automatically appends the required Razorpay ProGuard keep rules into `android/app/proguard-rules.pro` during `expo prebuild`.
- **Server Verification**: Every payment creates an order via `POST /api/create-order`, opens native Razorpay Checkout, and verifies `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature` via `POST /api/verify-payment` before Firestore is updated.

---

## 9. Android Development Build (Local Gradle)

```powershell
# 1. Generate native android/ directory
npx expo prebuild --platform android

# 2. Build and install debug dev-client onto connected device or emulator
$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
npx expo run:android
```

---

## 10. Production Release APK & Signing Instructions

### Step 1: Generate Your Production Keystore (One-Time)
Keep this keystore file backed up securely **outside** git (losing it prevents signing future updates for the same app ID). Storing it in `keystore/` keeps it safe across `expo prebuild --clean`.

```powershell
New-Item -ItemType Directory -Force -Path keystore
keytool -genkeypair -v -storetype PKCS12 `
  -keystore keystore\gym-trainer-release.keystore `
  -alias gymtrainer `
  -keyalg RSA -keysize 2048 -validity 10000
```

### Step 2: Configure `keystore\keystore.properties` (Gitignored)
Create `keystore\keystore.properties`:

```properties
storeFile=gym-trainer-release.keystore
storePassword=YOUR_STORE_PASSWORD
keyAlias=gymtrainer
keyPassword=YOUR_KEY_PASSWORD
```

> `./plugins/withAndroidReleaseSigning.js` automatically configures `signingConfigs.release` in `android/app/build.gradle` to read `keystore/keystore.properties` (or `GYM_KEYSTORE_FILE` / `GYM_KEYSTORE_PASSWORD` / `GYM_KEY_ALIAS` / `GYM_KEY_PASSWORD` environment variables in CI).

### Step 3: Build the Signed Release APK

```powershell
# Ensure .env has your production/test public keys before bundling!
npx.cmd expo prebuild --platform android
$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleRelease
cd ..
```

The signed split APKs are output at:
- `android/app/build/outputs/apk/release/app-arm64-v8a-release.apk` (recommended for modern 64-bit Android phones)
- `android/app/build/outputs/apk/release/app-armeabi-v7a-release.apk` (for older 32-bit Android phones)

### Step 4: Refresh / Reinstall on a USB-Connected Android Phone

Whenever you edit TypeScript code or `.env` and want to push an updated standalone release APK to your phone over USB:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"

# 1. Confirm USB debugging is connected ("device", not "unauthorized")
& $adb devices

# 2. Force-rebundle JS (picks up .env changes too) and rebuild release APKs
cd android
.\gradlew.bat :app:createBundleReleaseJsAndAssets --rerun assembleRelease
cd ..

# 3. Update app on your phone (keeps login data) and launch it
& $adb install -r android\app\build\outputs\apk\release\app-arm64-v8a-release.apk
& $adb shell am start -n com.gymtrainer.mobile/.MainActivity
```

> **Tip for fast UI development (no APK rebuild needed):**
> Install the debug dev client once (`npx.cmd expo run:android --device`), then on future coding sessions run:
> ```powershell
> & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8081 tcp:8081
> npx.cmd expo start --dev-client
> ```
> Saving any file in VS Code refreshes the app on your phone over USB in 1–2 seconds.

---

## 10B. Demo Accounts & Content Seeding

To populate Firestore with sample Workouts, Diet Plans, and Tips across **Basic**, **Pro**, and **Premium** plans (and create demo member accounts):

```powershell
# Seed Admin + all 108 content items + 3 demo member accounts
node scripts/seed-demo.mjs --admin-password="YOUR_TRAINER_PASSWORD" --demo-password="DemoGym@2026"

# Or seed ONLY content (using existing trainer@gmail.com password)
node scripts/seed-demo.mjs --mode=content-only --admin-password="YOUR_TRAINER_PASSWORD"
```

You can also sign in as `trainer@gmail.com` inside the app and tap **Profile → Open Admin Panel → Manage Workouts, Diets & Tips → Seed Full Demo Program**.

---

## 11. Distributing via GitHub Releases

1. Tag a release in Git:
   ```powershell
   git tag v1.0.0
   git push origin v1.0.0
   ```
2. Open **GitHub → Releases → Draft a new release**.
3. Select tag `v1.0.0`, add release notes, and attach `app-arm64-v8a-release.apk` (optionally renamed to `gym-trainer-v1.0.0-arm64.apk`) and `app-armeabi-v7a-release.apk` if supporting older 32-bit devices.
4. Publish the release so Android users can download and install the APK directly.

---

## 12. Future iOS Build Instructions (EAS Build)

This codebase is fully iOS-compatible (shared `SafeAreaView`, `KeyboardAvoidingView`, `AsyncStorage` Firebase persistence, and `LSApplicationQueriesSchemes` configured in `app.json` for Razorpay UPI apps).

When ready to build for iOS without a local Mac:

1. Install and log into EAS CLI:
   ```powershell
   npx eas-cli@latest login
   npx eas-cli@latest build:configure
   ```
2. Add your `EXPO_PUBLIC_*` environment variables to EAS Secrets or `eas.json` environment configuration.
3. Run a cloud iOS build (requires an Apple Developer account for distribution / TestFlight):
   ```powershell
   npx eas-cli@latest build --platform ios --profile preview
   ```
4. Submit to App Store Connect / TestFlight:
   ```powershell
   npx eas-cli@latest submit --platform ios
   ```

---

## 13. Troubleshooting

- **PowerShell says `npm.ps1 cannot be loaded because running scripts is disabled`**: Run `npm.cmd` / `npx.cmd` or enable RemoteSigned in PowerShell (`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`).
- **`Native Razorpay SDK is not linked` error**: You opened the app in Expo Go. Build and launch the custom dev build (`npx expo run:android`) or release APK instead.
- **`Network request failed` on Android**: Ensure `EXPO_PUBLIC_API_BASE_URL` is not `localhost` when using a device, and verify internet/firewall access.
- **Firebase error `auth/invalid-api-key` or Config Warning Banner**: Populate `.env` from `.env.example` and rebuild the JS bundle / APK.
- **Gradle fails to find Android SDK**: Set `$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"` before running `gradlew.bat`.
- **Ninja/CMake `Filename longer than 260 characters` on Windows**: `./plugins/withAndroidReleaseSigning.js` already configures a short staging path (`C:\c\a` + `CMAKE_OBJECT_PATH_MAX=225`) automatically during `expo prebuild` to prevent this. If you ever hit it after moving the repo, re-run `npx.cmd expo prebuild --platform android`.

# Android APK Build Guide (Capacitor)

Tractor Expo (`monthly_Expo`) includes Capacitor configuration ([capacitor.config.ts](../../../capacitor.config.ts)) to package the frontend as a standalone Android `.apk`.

---

## 1. Prerequisites for Compiling a Binary `.apk`
- **Node.js `22.12+` LTS** (or `24.x`)
- **Java JDK `25 LTS`** (`25.0.2+10`)
- **Android Studio + Android SDK (`ANDROID_HOME` / `ANDROID_SDK_ROOT`)** installed on the build machine or CI runner *(Note: if `ANDROID_HOME` is not set on the local workstation, generate the web bundle + Capacitor sync here and run `gradlew assembleDebug` / `assembleRelease` on a machine with Android SDK or GitHub Actions).*

---

## 2. Build & Sync Commands

```bash
cd monthly_Expo

# 1. Build code-split SPA static bundle for Capacitor (dist-web/)
VITE_API_BASE_URL=https://vno4trak93dbpllmxdcpalk6.213.210.37.249.sslip.io/api npm run build:web

# 2. Sync Android project
npx cap sync android

# 3. Build Debug APK (or open in Android Studio)
cd android
./gradlew assembleDebug    # output: android/app/build/outputs/apk/debug/app-debug.apk
# Or for Play Store / signed release APK:
./gradlew assembleRelease
```

---

## 3. Environment Notes for Mobile APK
- Point `VITE_API_BASE_URL` to your HTTPS backend domain (e.g., `https://api.tractorexpo.example/api`) before running `npm run build:apk`, or use local Demo Mode (`VITE_DATA_MODE=demo`) for offline testing.
- Include `https://localhost` / `capacitor://localhost` in backend `APP_CORS_ALLOWED_ORIGINS` so the Android WebView can call the Spring Boot API cleanly.

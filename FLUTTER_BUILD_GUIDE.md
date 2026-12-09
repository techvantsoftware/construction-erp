# FLUTTER_BUILD_GUIDE.md

> **Mobile Stack:** Flutter + Dart (Android & iOS-ready), Riverpod, GoRouter, Dio, `flutter_secure_storage`, `sqflite`, `firebase_messaging`, `geolocator`, `image_picker`, `mobile_scanner`.

---

## 1. Prerequisites
- Flutter SDK `>=3.22` (Dart `>=3.4.0 <4.0.0`)
- Android Studio / Android SDK (Compile SDK 34, Min SDK 23)
- Firebase project (`google-services.json` in `mobile/android/app/` for FCM push notifications)

---

## 2. Configure Release Signing (Play Store AAB)
1. Generate a keystore:
   ```bash
   keytool -genkey -v -keystore erp-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias erp_key
   ```
2. Add `mobile/android/key.properties` and reference it in `mobile/android/app/build.gradle` before publishing to Google Play.

---

## 3. Build Commands
1. Install packages:
   ```bash
   cd mobile
   flutter pub get
   ```
2. **Debug / Local Emulator:**
   ```bash
   flutter run --dart-define=ERP_API_URL=http://10.0.2.2:5000/api/v1
   ```
3. **Production Android APK:**
   ```bash
   flutter build apk --release --dart-define=ERP_API_URL=https://api.yourdomain.com/api/v1
   ```
   Output: `mobile/build/app/outputs/flutter-apk/app-release.apk`
4. **Production Android App Bundle (AAB):**
   ```bash
   flutter build appbundle --release --dart-define=ERP_API_URL=https://api.yourdomain.com/api/v1
   ```
   Output: `mobile/build/app/outputs/bundle/release/app-release.aab`

---

## 4. App Icon & Splash Screen
- Replace `mobile/android/app/src/main/res/mipmap-*/ic_launcher.png` (or run `flutter_launcher_icons`) with the Techvant Construction ERP icon.
- Android permissions (`INTERNET`, `CAMERA`, `ACCESS_FINE_LOCATION`, `READ_MEDIA_IMAGES`, `POST_NOTIFICATIONS`) are configured in `mobile/android/app/src/main/AndroidManifest.xml`.

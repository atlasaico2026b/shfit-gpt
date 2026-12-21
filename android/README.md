# ATLAS SHIFT for Android

This Android application packages the existing ATLAS SHIFT offline-first web app in a native Android WebView shell.

## Build

The repository workflow `.github/workflows/android-apk.yml` builds a debug APK on pushes to `main` or `android-apk` that touch the Android wrapper or app sources.

The workflow:
1. Copies the complete web application into `app/src/main/assets/www`.
2. Builds the Android app with JDK 17 and Gradle 8.9.
3. Publishes `app-debug.apk` as the `ATLAS-SHIFT-Android-APK` workflow artifact.

## Runtime

- Application ID: `com.atlas.shift`
- Minimum Android: API 23 (Android 6.0)
- Target Android: API 35
- Web content is bundled inside the APK; no hosted website is required at runtime.
- The WebView uses the HTTPS app-assets origin so browser storage APIs work in a secure context.
- The Android manifest intentionally does not request Internet access. The app remains local/offline.
- File selection is enabled for importing local backup files.

## Install

Download `app-debug.apk` from the successful **Build ATLAS SHIFT Android APK** workflow run, transfer it to the Android device, and install it. Android may ask permission to install apps from the selected file manager/browser.

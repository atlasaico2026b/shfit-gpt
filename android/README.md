# ATLAS SHIFT HSE for Android

Native Android wrapper for the offline-first ATLAS SHIFT HSE application.

## App identity

- Installed app name: **ATLAS SHIFT HSE**
- Developer: **سپهر ممبینی**
- Application ID: `com.atlas.shift` (kept stable to preserve the package identity and local app data)
- Version: `1.1.0` (versionCode `2`)
- Minimum Android: API 23 (Android 6.0)
- Target Android: API 35
- Web content is bundled in the APK; normal app operation does not require the hosted website.

## Build outputs

The workflow always builds a debug APK for device testing. A signed marketplace APK and a signed Android App Bundle (AAB) for Google Play are built only after the four private signing secrets below are configured in GitHub Actions.

## One-time release signing setup

Never commit the release keystore or its password to this repository.

Create these GitHub Actions repository secrets from the private release-key package:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded contents of the PKCS#12 keystore.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: `atlas-shift-hse`.
- `ANDROID_KEY_PASSWORD`: private-key password (same as the keystore password for the generated key).

With GitHub CLI installed and authenticated, run PowerShell from the folder containing the downloaded keystore:

```powershell
$env:ANDROID_KEYSTORE_BASE64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes(".\ATLAS-SHIFT-HSE-upload-key.p12"))
$env:ANDROID_KEYSTORE_PASSWORD = (Get-Content ".\atlas-signing-password.txt" -Raw).Trim()
$env:ANDROID_KEY_ALIAS = "atlas-shift-hse"
$env:ANDROID_KEY_PASSWORD = $env:ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEYSTORE_BASE64 --body $env:ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD --body $env:ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS --body $env:ANDROID_KEY_ALIAS
gh secret set ANDROID_KEY_PASSWORD --body $env:ANDROID_KEY_PASSWORD
Remove-Item Env:ANDROID_KEYSTORE_BASE64,Env:ANDROID_KEYSTORE_PASSWORD,Env:ANDROID_KEY_ALIAS,Env:ANDROID_KEY_PASSWORD
```

After adding the secrets, run **Build ATLAS SHIFT HSE Android** with `workflow_dispatch` or push a change to the `android-apk` branch. Download `ATLAS-SHIFT-HSE-Android-Release-APK` for stores that accept APK files, or `ATLAS-SHIFT-HSE-Google-Play-AAB` for Google Play. The exact same keystore must be preserved and reused for every future update.

The generated certificate is a self-signed Android application-signing certificate. It establishes signing identity and package-update continuity; it is not a government-issued identity certificate or a guarantee of marketplace approval. Google Play may require an Android App Bundle (AAB) and Play App Signing during publication.

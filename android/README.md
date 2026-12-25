# ATLAS SHIFT HSE for Android

Native Android WebView wrapper for the offline-first ATLAS SHIFT HSE application.

## App identity

- Installed app name: **ATLAS SHIFT HSE**
- Developer: **سپهر ممبینی**
- Application ID: `com.atlas.shift.hse.android` (stable, see "Package identity decision" below)
- Version: `1.2.0` (versionCode `8`)
- Minimum Android: API 23 (Android 6.0)
- Target Android: API 35
- Web content is bundled in the APK; normal app operation does not require the
  hosted website. All data is stored locally (IndexedDB + localStorage, with an
  encrypted fallback) and survives app restarts.

## Package identity decision (final)

The Android `applicationId` churned across early releases while the project
settled its signing and packaging:

| Release | versionCode | applicationId |
|---|---|---|
| 1.1.0–1.1.1 | 2–4 | `com.atlas.shift` |
| 1.1.3 | 5 | `com.atlas.shift.hse` |
| 1.1.4 | 6 | `com.atlas.shift.hse.mobile` |
| 1.1.5 | 7 | `com.atlas.shift.hse` |
| **1.2.0** | **8** | **`com.atlas.shift.hse.android`** |

From this point the package ID is **`com.atlas.shift.hse.android`** and must not
change. Changing the `applicationId` again would orphan the data of every user
who installed a 1.2.0 build, because Android treats a changed package as a
different app.

### Signing continuity

Android only lets a *new* release of a package update an *existing* install if
both are signed with the **same key**. The 1.2.0 package must be signed with a
dedicated, long-lived release key (see "One-time release signing setup"). That
key is the single source of signing truth for every future `com.atlas.shift.hse.android`
release. The older `com.atlas.shift` / `com.atlas.shift.hse*` builds used an
earlier key; they cannot receive updates from the new package, but that is
intended — they are superseded by the stable `com.atlas.shift.hse.android` line.

## Behavioral test coverage

Two automated layers guard the Android navigation regression (menus showing the
dashboard instead of their own content):

- `node tests/route-controller.cjs` — pure-Node, drives the *shipped* route
  controller from `app.js` for every main-menu destination and the documented
  alias routes; asserts each renders its own view and never silently falls back
  to the dashboard, that back/forward re-reads the URL, and that a blocked
  `pushState` still navigates via the `replaceState` fallback. No browser needed.
- `node tests/android-mobile-layout.cjs` — asserts the Android layout, WebView
  route controller, package identity, and non-debuggable build contract.
- `npx playwright test -c tests/e2e/playwright.config.cjs` — real Chromium E2E:
  every menu shows its own content, back/forward, cold-start URL routing,
  offline mode, data persistence across restart, and backup/restore.

## One-time release signing setup

Never commit the release keystore or its password to this repository.

Create these four GitHub Actions **repository secrets** from the private
release-key package:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded contents of the PKCS#12 keystore.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: e.g. `atlas-shift-hse`.
- `ANDROID_KEY_PASSWORD`: private-key password.

With the GitHub CLI authenticated, from the folder containing the keystore:

```powershell
$env:ANDROID_KEYSTORE_BASE64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes(".\ATLAS-SHIFT-HSE-release-key.p12"))
$env:ANDROID_KEYSTORE_PASSWORD = (Get-Content ".\atlas-signing-password.txt" -Raw).Trim()
$env:ANDROID_KEY_ALIAS = "atlas-shift-hse"
$env:ANDROID_KEY_PASSWORD = $env:ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEYSTORE_BASE64 --body $env:ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD --body $env:ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS --body $env:ANDROID_KEY_ALIAS
gh secret set ANDROID_KEY_PASSWORD --body $env:ANDROID_KEY_PASSWORD
```

After the four secrets exist, run **Build ATLAS SHIFT HSE Android**
(`workflow_dispatch`) or push a change to `android-apk`. The workflow:

1. runs the routing + layout regression tests,
2. restores the release key from the secrets (never stored in the repo),
3. builds a signed release APK **and** a signed Google Play AAB,
4. verifies the signature and package identity with `apksigner`/`aapt`,
5. publishes both to a versioned GitHub Release and logs their SHA-256.

The same keystore must be preserved and reused for every future update.

The generated certificate is a self-signed Android application-signing
certificate. It establishes signing identity and package-update continuity; it
is not a government-issued identity certificate or a guarantee of marketplace
approval. Google Play may require an Android App Bundle (AAB) and Play App
Signing when you publish there.

## Debug vs. release

The workflow only produces a **debuggable** APK when release signing is *not*
configured (as a local dev/test convenience). That debug build is explicitly
verified to be **non-debuggable** (`android:debuggable` must be absent/false)
so it can still be installed and exercised on a device. It is **not** the
marketplace package — a marketplace install must use the signed release build.

# Polyvo Android app (Trusted Web Activity)

This folder is the Android app for Polyvo. It is a **Trusted Web Activity (TWA)**, made with Google's
[Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap): a thin Android app that opens
https://www.polyvocards.com full screen in Chrome. Every Vercel deploy updates the app. A new
Android build is only needed when something in this folder changes (name, icon, colors, version…).

- Package name: `com.polyvocards.app` (it can never change after the first Google Play upload)
- Opens: `https://www.polyvocards.com/?app=android` (the app uses `?app=android` to know it runs inside the Android app: `isAndroidApp()` in `src/lib/platform.js`)
- If the phone has no Chrome (or another browser that supports TWAs): Custom Tabs, never a WebView (Google sign-in doesn't work in a WebView)
- Target API level 36 (Android 16), minimum 24 (Android 7)

## Rules

- **Edit only `twa-manifest.json`**, then run `npx @bubblewrap/cli update` (step 5). Bubblewrap
  rebuilds the Gradle project from that file and overwrites hand edits anywhere else.
- **The signing key never goes in this repo** (the repo is public). It lives in `~/polyvo-keys/`.
  `.gitignore` blocks `*.keystore`, `*.jks`, `*.apk`, `*.aab` and the build folders.
- Passwords are only ever typed into the terminal when Bubblewrap or keytool asks. Never write them
  into a file, and don't put them in environment variables (they end up in the shell history).
  Keep them in a password manager.

## The signing key (upload key)

- File: `~/polyvo-keys/polyvo-upload.keystore`, alias `polyvo-upload`.
- In `twa-manifest.json` the path is written **relative to this folder**:
  `../../polyvo-keys/polyvo-upload.keystore`. That works because the repo is at
  `~/polycards` (so `android/../../` is the home folder). **If the repo folder moves, change
  `signingKey.path`**, or pass the path for one build: `npx @bubblewrap/cli build --signingKeyPath=/full/path/polyvo-upload.keystore`.
- **Back it up.** Keep a copy of `~/polyvo-keys/` and the two passwords somewhere safe (not in
  the repo, not in a shared folder). A lost upload key can be replaced through Google Play support,
  but it is slow.
- **Builds only work on a computer that has the keystore.** To build on the Windows PC later, copy
  the keystore there, outside the repo, and set `signingKey.path` (or `--signingKeyPath`) to match.
- Its SHA-256 fingerprint is in `public/.well-known/assetlinks.json` and in `fingerprints` here.
  Fingerprints are public by design; the key file and passwords are not.

## Installed on the Mac (by Bubblewrap, on its first run)

- JDK 17 (Eclipse Temurin) in `~/.bubblewrap/jdk/`
- Android SDK command-line tools, build tools and platform in `~/.bubblewrap/android_sdk/`
- `~/.bubblewrap/config.json` (the two paths above)
- Gradle in `~/.gradle/` (on the first build)
- Bubblewrap itself only in npm's cache (`npx`, no global install)

To remove everything: delete `~/.bubblewrap`, `~/.gradle` and `~/.npm/_npx`.

## Steps

### 1. Turn on USB debugging on the phone (once)

1. Settings → About phone → tap **Build number** 7 times (enter the phone's PIN if asked).
   "You are now a developer" appears.
2. Settings → System → **Developer options** → turn on **USB debugging**.
3. Connect the phone to the Mac with a USB cable. On the phone, tap **Allow** on
   "Allow USB debugging?" (tick "Always allow from this computer").

### 2. Build

From this folder:

```
cd ~/polycards/android
npx @bubblewrap/cli build
```

It asks for the keystore password and the key password. It makes:

- `app-release-signed.apk`: for installing on a phone over USB
- `app-release-bundle.aab`: for uploading to Google Play later

Both stay out of git.

### 3. Install on the phone

```
npx @bubblewrap/cli install
```

(or `~/.bubblewrap/android_sdk/platform-tools/adb install -r app-release-signed.apk`). If it says adb is
missing, install it with the SDK manager in `~/.bubblewrap/android_sdk/` (`sdkmanager "platform-tools"`).

The Polyvo icon appears on the phone. Open it.

### 4. Check the address bar is gone

The app only opens without an address bar once `https://www.polyvocards.com/.well-known/assetlinks.json`
is live (merged to main and deployed; preview addresses don't count). Until then it works, but
shows a thin address bar at the top.

- `curl -i https://www.polyvocards.com/.well-known/assetlinks.json` → `200`, `content-type: application/json`, no redirect
- Google's tester: https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://www.polyvocards.com&relation=delegate_permission/common.handle_all_urls
- On the phone: `adb shell pm get-app-links com.polyvocards.app` → `www.polyvocards.com: verified`
  (if it says something else after deploying, uninstall and install the app again)

### 5. After changing twa-manifest.json

```
cd ~/polycards/android
npx @bubblewrap/cli update
npx @bubblewrap/cli build
```

`update` raises the version by one. Use `--skipVersionUpgrade` to keep it, or
`--appVersionName=0.2.0` to set the name. Every upload to Google Play needs a higher
`appVersionCode`.

## Test build vs. Google Play build

With Play App Signing, Google re-signs the app with **its own key** before phones download it.
So the USB test build (signed with the upload key) and a build from Google Play have **different
signatures**, and Android won't install one over the other. **Uninstall the old one first**
(long-press the icon → Uninstall, or `adb uninstall com.polyvocards.app`). Nothing is lost: sign-in
and study data live in Chrome and Supabase, not in the app.

After the first upload, Play Console → Test and release → App integrity → **App signing** shows
Google's SHA-256 fingerprint. Add it as a second entry in `public/.well-known/assetlinks.json` (keep
the upload key's, so USB test builds stay full screen).

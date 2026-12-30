# TutorScout Android App (Android 11+)

This folder holds the checked-in Android branding and native integration for **TutorScout**:

- `res/` — Adaptive launcher icons (`mipmap-mdpi` through `mipmap-xxxhdpi`, plus `mipmap-anydpi-v26` XML and teal `#0F766E` background)
- `MainActivity.java` — Native Android Share handler (`ACTION_SEND` `text/plain`) so you can share tuition posts from Facebook, WhatsApp, or Telegram straight into **Analyze Posts**
- `www/index.html` — Branded offline fallback screen

## Option 1: Install directly on Android 11 via Chrome (no build needed)

1. Open your published TutorScout URL in **Chrome on Android 11**.
2. Tap **⋮** → **Install app** (or **Add to Home screen**).
3. Launch **TutorScout** from your home screen. You can also share text directly to TutorScout from other apps.

## Option 2: Download a compiled `.apk` via GitHub Actions

1. Push this repository to GitHub.
2. Open the **Actions** tab and wait for **Build Android APK** to finish.
3. Download the `tutorscout-android-apk` artifact (`app-debug.apk`) and install it on your Android 11 phone.
4. To point the APK at a different hosted URL, set a repository variable named `APP_URL` under **Settings → Secrets and variables → Actions → Variables**, or run **Build Android APK** manually with a custom `app_url`.

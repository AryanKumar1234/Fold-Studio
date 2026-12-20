# Fold AI Studio — Android APK

This folder contains the native Android Kotlin project that packages **Fold AI Studio** into an installable `.apk` (`ai.fold.studio`).

## Automatic APK Build via GitHub Actions

1. Push this repository to GitHub.
2. Open the **Actions** tab and select **Build Android APK**.
3. Wait for the run to finish (or click **Run workflow** and optionally pass your published HTTPS app URL).
4. Download the **Fold-AI-Studio-APK** artifact (`Fold-AI-Studio.apk`) and install it on your Android phone.

## Security Note

No API keys are bundled in the APK. **Fold Assistant** calls stay server-side on your published HTTPS app URL, while **Fold Core Nano** runs directly inside the app WebView.

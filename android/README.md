# Fold AI Studio — Offline Android APK

This folder packages **Fold AI Studio** and the pre-trained **Fold Core 1M** neural transformer (1,058,619+ weights trained from scratch, bundled as `models/fold-core-1m.bin`) directly inside the `.apk` (`ai.fold.studio`) using `WebViewAssetLoader`.

It opens, trains, inspects attention/gradients, and chats with **Fold Core 1M** **100% offline** in airplane mode with zero server or internet required.

## Automatic APK Build via GitHub Actions

1. Push this repository to GitHub.
2. Open the **Actions** tab and select **Build Android APK**.
3. The workflow builds the Vite bundle (`dist/`), embeds it into `android/app/src/main/assets/web/`, and compiles `Fold-AI-Studio-Offline.apk`.
4. Download the **Fold-AI-Studio-Offline-APK** artifact and install it on your Android phone.

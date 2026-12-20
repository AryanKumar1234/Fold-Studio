# Fold AI Studio for Android

Use **Build Android APK** in GitHub Actions. The job runs model tests, builds the web app, checks offline chat in a mobile Chrome viewport, replaces the bundled web assets, signs the release APK and verifies it. Choose **Publish** on a manual run from main for a new version.

## Updates and signing

Version 1.4.0 starts a new signing identity. To migrate from 1.3.0 or older, export any work and uninstall the old app, which also removes downloaded models. Future updates installed over 1.4.0 with the same package name, signing key and a higher version code retain app data.

Increment versionCode and versionName in android/app/build.gradle.kts before publishing. The isolated signing job on main reads STUDIO_KEYSTORE_BASE64 and STUDIO_STORE_PASSWORD from GitHub Actions secrets. Use alias studio. A missing secret or unexpected certificate fails the build. Keep the original keystore and password private. Avoid regenerating them for routine releases.

The expected signing certificate SHA-256 is `37f9b872bbff134683a58238b964cbb8615e9e8448a2761bc3600d358a07b7c2`.

## Navigation and performance

The top arrow, Escape and Android Back share a handler. Open dialogs close first. Studio returns to the previous tool, then to Chat. Android handles Back normally at the root. A dedicated Web Worker owns Fold Core generation, training, attention and export preparation. Pause finishes the active step before accepting another run. Qwen runs independently in the Android engine.

For local builds, run npm install and npm run build at the repository root. Replace the entire contents of android/app/src/main/assets/web with the new dist output before running Gradle. The checked-in WebView assets are a historical snapshot. The workflow always refreshes them.

For optional Qwen 1.5B, 2B, 3B and 4B downloads, see [the model guide](../models/README.md). Before building locally, save the [3B research license](https://github.com/AryanKumar1234/Fold-Studio/releases/download/qwen-chat-3b-q4km/LICENSE.txt) as android/app/src/main/assets/QWEN-3B-LICENSE.txt. CI fetches this automatically, checks its hash, then tests the signed update over the published v1.4.0 APK in an Android 15 emulator.

## Offline model

Fold Core 1M is a small, single-turn English learning model. Its 1,047,212 weights occupy 4,188,848 bytes on disk. The bundled chat checks each generation against a local lesson, retries with a similar known question when needed, and asks for a rephrase outside its coverage. The app labels checked and guided replies. Playground shows unconstrained predictions. No network or other model is used for local answers.

The decoder has four pre-normalized transformer blocks with eight attention heads, width 128 and 512 hidden feed-forward units. Its 940-token vocabulary covers known words and numbers with character fallback. The architectural window is 96 tokens. Actual training examples are shorter. It does not learn arbitrary multi-turn conversations or build whole apps.

## Reproducing the training run

From the repository root with Python 3.11+, NumPy 2 and Node 22.18+ installed, run

```sh
python3 scripts/core/train.py
node scripts/core/evaluate.mjs build/core --base
```

Training uses 603 original prompts with ten template forms per prompt, including the original. They share 105 replies. The last phrasing on each lesson line is excluded from training. Validation measures response-token loss for those paraphrases of familiar topics. The loss cannot be compared directly with the old character model's loss. Each update samples 16 examples with replacement. The on-device training controls default to a batch of one and use standard next-token training on the editable corpus. Choose Fold Chat on the Dataset tab to reload the original trained weights.

To evaluate a fresh checkpoint in the app, copy build/core/weights.bin to public/models/fold-core-1m.bin and build/core/meta.json to src/ml/pretrained-meta.json. Run `node scripts/core/check.mjs --held` for the checked-chat evaluation. Keep weights and vocabulary together. The older scripts outside scripts/core target earlier character checkpoints.

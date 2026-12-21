# Fold AI Studio for Android

Use **Build Android APK** in GitHub Actions. The job runs model tests, builds the web app, checks offline chat in a mobile Chrome viewport, replaces the bundled web assets, signs the release APK and verifies it. Choose **Publish** on a manual run from main for a new version.

## Updates and signing

Version 1.4.0 starts a new signing identity. To migrate from 1.3.0 or older, export any work and uninstall the old app, which also removes downloaded models. Future updates installed over 1.4.0 with the same package name, signing key and a higher version code retain app data.

Increment versionCode and versionName in android/app/build.gradle.kts before publishing. The isolated signing job on main reads STUDIO_KEYSTORE_BASE64 and STUDIO_STORE_PASSWORD from GitHub Actions secrets. Use alias studio. A missing secret or unexpected certificate fails the build. Keep the original keystore and password private. Avoid regenerating them for routine releases.

The expected signing certificate SHA-256 is `37f9b872bbff134683a58238b964cbb8615e9e8448a2761bc3600d358a07b7c2`.

## Navigation and performance

The top arrow, Escape and Android Back share a handler. Open dialogs close first. Studio returns to the previous tool, then to Chat. Android handles Back normally at the root. A dedicated Web Worker owns Fold Core generation, training, attention and export preparation. Pause finishes the active step before accepting another run. Fold Chat runs independently in the Android engine.

For local builds, run npm install and npm run build at the repository root. Replace the entire contents of android/app/src/main/assets/web with the new dist output before running Gradle. The checked-in WebView assets are a historical snapshot. The workflow always refreshes them.

For optional Fold 1.5B, 2B, 3B and 4B downloads, see [the model guide](../models/README.md). CI verifies the 3B research license and runs the Android 15 emulator upgrade test over the published v1.5.0 APK.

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

## Chat history

Open **Chat history** in the chat header or the navigation menu. Studio saves conversations locally starting in v1.6.0. Earlier versions kept conversations in memory. There is no earlier chat database to import. Use **New chat** to start another conversation without removing the existing one.

Search titles, model names or message text. The options button beside each conversation lets you pin, rename, duplicate, archive, restore, export, share or permanently delete it. Archived conversations appear under **Archived**. Opening one restores it. Each model reopens its own selected conversation. Removing a download leaves its conversations readable. Reinstall the same model to continue.

History uses IndexedDB inside the app's WebView. Only changed conversations are written. A new prompt and a finished reply save immediately, with periodic checkpoints during streaming. An interrupted reply may lose its last few tokens. Fold Core and installed Fold models work offline. Using the optional web assistant still sends prompts to its configured server. No history sync is enabled.

**Export Markdown** saves a readable copy with the Android document picker. **Share** opens the system chooser. Pick a destination you trust. Deleting a chat in Studio does not remove copies you exported. Clearing app data or uninstalling Studio removes all in-app history.

## Contextual questions in v1.7.0

Each Chat model uses a small shared intent classifier before generation. A multinomial logistic regression model learns seven classes from synthetic prompts. To regenerate the weights run `node scripts/core/train-intent.mjs` in the repository root on Node 22.18 or newer. Run `node scripts/core/check-intent.mjs` for the separate paraphrase check and `node --test src/chat/*.test.ts` for end-to-end routing examples. The classifier measures the type of request. Names of current leaders and live figures come from the network. The offline language models and downloaded GGUFs remain unchanged.

Try “PM of India”, “What about USA?” and “And the UK?” in one thread. Only the previous turn in this chat can contribute a topic. To retry a failed 1.6.2 follow-up, ask it again after upgrading. Fold can recover the topic from the earlier lookup. For a weather forecast, try “Weather in Bengaluru”, “Tomorrow?” and “And Mumbai?”. An incomplete question may prompt for a country or city. Plan and Code skip this logic.

Resolved topics are stored with the corresponding reply on this device. Refresh uses that same topic after a reload or a change of subject. Private-looking inputs and the Auto toggle still gate searches. Online searches may send relevant public terms from a previous question, such as its city or the office being discussed. Whole conversations and raw prior replies are excluded. When Fold Core lacks an offline answer, Search online is available for a manual lookup.

## In-chat live answers

In Chat mode with Fold Core or an installed model, “PM of India” checks the current official profile. Supported offices can also use Wikipedia's incumbent field. Weather and time-zone queries by city use Open-Meteo. Frankfurter provides dated currency reference rates. Google News provides recent headlines, which are labelled as coverage when there is no verified direct answer. Reference searches can use a Wikipedia excerpt. Availability depends on connectivity, coverage and source formats. Website changes or rate limits can cause a lookup to fail.

The globe and **Models → Auto-search online** share one setting. It defaults to on and respects the previous setting. The current question or resolved terms go to public sources. Some private-looking text requires a tap. Classification can be wrong, so turn automatic lookups off before entering sensitive information. The local models do not receive web markup. Plan and Code modes stay local. Device dates and local times are read from the phone clock.

Android checks for a validated connection and fetches allowlisted HTTPS endpoints on background threads. The app shows the result, check time and sources inside chat. Tap a source to open it externally or Refresh to update the answer. Offline, connect through Internet settings and tap Try again. No automatic search occurs when reopening a chat or reconnecting. Answers and source links are stored locally. A restored pending search becomes a retry prompt.

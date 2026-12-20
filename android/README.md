# Fold AI Studio for Android

Use **Build Android APK** in GitHub Actions. The job runs model tests, builds the web app, checks offline chat in a mobile Chrome viewport, replaces the bundled web assets, signs the release APK and verifies it. Choose **Publish** on a manual run from main for a new version. Configure the four Studio signing secrets in the workflow before shipping builds intended to update one another. Without them the workflow uses a one-time signing key.

For local builds, run npm install and npm run build at the repository root. Replace the entire contents of android/app/src/main/assets/web with the new dist output before running Gradle. The checked-in WebView assets are a historical snapshot. The workflow always refreshes them.

For the optional Fold2 Qwen model, see [the model guide](../models/README.md).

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

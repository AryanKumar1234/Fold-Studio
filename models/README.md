# Offline chat in Fold Studio

Open **Chat → Fold AI** or tap **Fold models** above the message box. Choose **Install** next to a model. Keep Studio open, preferably on Wi-Fi. When verification finishes, Studio selects the model automatically. No API key is required. Prompts stay on the device in offline mode.

| Fold name | Original model | Download | License |
| --- | --- | ---: | --- |
| Fold 1.5B | [Qwen2.5 1.5B Instruct](https://github.com/AryanKumar1234/Fold-Studio/releases/tag/qwen-chat-1.5b-q4km) | 1.12 GB | Apache 2.0 |
| Fold 2B | [Qwen3.5 2B](https://github.com/AryanKumar1234/Fold-Studio/releases/tag/qwen-chat-2b-q4km) | 1.28 GB | Apache 2.0 |
| Fold 3B | [Qwen2.5 3B Instruct](https://github.com/AryanKumar1234/Fold-Studio/releases/tag/qwen-chat-3b-q4km) | 2.10 GB | [Non-commercial research or evaluation only](https://github.com/AryanKumar1234/Fold-Studio/releases/download/qwen-chat-3b-q4km/LICENSE.txt) |
| Fold 4B | [Qwen3.5 4B](https://github.com/AryanKumar1234/Fold-Studio/releases/tag/qwen-chat-4b-q4km) | 2.74 GB | Apache 2.0 |

Use a 64-bit ARM Android 9+ device with an up-to-date WebView. Larger models need more free memory during chat. Try 1.5B or 2B first if memory is limited. These are optional Q4_K_M text models for inference. Fold Core 1M remains bundled and trainable. Chat, Plan and Code generate text. Studio does not execute generated code.

Use **Pause** and **Resume** for interrupted downloads. Studio assembles 4B automatically from two release files and checks the full SHA-256 before activation. You can keep multiple models, switch with **Use**, or tap the trash icon and confirm to remove one. Each model has a separate chat in the current session. Install over v1.4.0 or v1.5.0 to keep existing models and partial downloads. Uninstalling Studio clears downloads.

## Code and chat

Copy a code block with **Copy code**. The app renders generated HTML as text. Check generated code before running it. It can be incomplete, especially when Studio displays the response limit notice. The chat buffer keeps a short recent history, including the end of a long reply when possible.

Fold Chat uses the original model weights listed above. The v1.5.1 changes are in the runtime, chat prompts and user interface. One memory-mapped model can stay loaded for up to 60 seconds between requests. Each turn starts with fresh inference state. Backgrounding Studio or a low-memory signal releases the cache on the worker.

## Implementation

The signed [catalog](../android/app/src/main/assets/fold.tsv) pins the expected bytes and SHA-256 for each release. The [installer](../android/app/src/main/java/app/fold/studio/ModelPack.java) resumes each model into its own temporary file. The [CPU test](../.github/workflows/test-fold.yml) interrupts and resumes the actual downloads and checks a generated answer with the same engine source used for Android.

The visual mark and chat integration originate in [Fold2](https://github.com/AryanKumar1234/Fold-AI/tree/2f4a65c02bdf8d7d515811d1d5ee5e909e1c0e11/android). The updated ARM64 engine builds from [fold.cpp](../scripts/fold/fold.cpp) with llama.cpp b10000 using [the native workflow](../.github/workflows/native-fold.yml). The packaged LLAMA.txt contains its MIT license.

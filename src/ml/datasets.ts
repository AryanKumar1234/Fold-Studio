import type { DatasetPreset } from './types';

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    id: 'fold-logic',
    name: 'Fold Logic Q&A',
    domain: 'Reasoning',
    description: 'Compact structured prompt-response pairs about architecture, gradients, and folding state.',
    samplePrompt: 'Q: How does attention ',
    text: `Q: Hi
A: Hello! I am Fold Core 1M running locally and offline right inside your app.

Q: Who are you?
A: I am Fold Core 1M, a 1-million-parameter transformer trained from scratch in TypeScript.

Q: How does attention work?
A: Attention scores queries against keys, masks future tokens, applies softmax, and blends values.

Q: Why use layer norm?
A: Layer norm centers and scales each token vector so gradients stay stable across deeper blocks.

Q: What does AdamW update?
A: AdamW tracks first and second gradient moments, corrects bias, and applies decoupled weight decay.

Q: How does a model learn?
A: It runs a forward pass, measures cross-entropy loss, backpropagates gradients, and steps weights down.

Q: What is causal masking?
A: Causal masking blocks every token from attending to positions that come later in the sequence.

Q: Why clip gradient norm?
A: Gradient clipping caps steep updates so a single noisy batch cannot destabilize training loss.

Q: What sets model capacity?
A: Embedding width, layer count, attention heads, and feed-forward expansion determine parameter count.

Q: How does temperature sample?
A: Lower temperature sharpens probabilities toward top tokens; higher temperature increases variety.

Q: Why keep a validation split?
A: Validation loss tests whether the network generalizes beyond examples it already memorized.

Q: What does residual flow do?
A: Residual links add each block output back to its input so gradient signals bypass deep bottlenecks.

Q: How does token encoding work?
A: The tokenizer maps each character to an integer index that looks up a learned embedding row.

Q: What happens after training?
A: Export weights and config to JSON, load them into the runner, and deploy beside existing code.

Q: How do I build an Android screen?
A: Use Kotlin with @Composable functions, Material 3 components, and a ViewModel holding StateFlow.

Q: What is Jetpack Compose?
A: Jetpack Compose is Android's declarative UI toolkit where screens react automatically to state updates.

Q: How does StateFlow work?
A: StateFlow holds the latest UI state in a ViewModel and emits updates safely to Compose screens.

Q: How do I store data offline on Android?
A: Use Room with a Repository layer for structured SQLite data, or DataStore for small preferences.

Q: Can you run offline?
A: Yes. Fold Core 1M weights are bundled locally inside the app and need no internet connection.
`.trim(),
  },
  {
    id: 'ts-micro',
    name: 'TypeScript Patterns',
    domain: 'Code',
    description: 'Small idiomatic TypeScript helper functions for testing syntactic learning.',
    samplePrompt: 'export function ',
    text: `export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i] * b[i];
  }
  return sum;
}

export function norm(xs: number[]): number {
  return Math.sqrt(dot(xs, xs));
}

export function relu(x: number): number {
  return x > 0 ? x : 0;
}

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function scale(xs: number[], k: number): number[] {
  return xs.map((x) => x * k);
}

export function add(a: number[], b: number[]): number[] {
  return a.map((x, i) => x + b[i]);
}
`.trim(),
  },
  {
    id: 'verse',
    name: 'Metered Verse',
    domain: 'Language',
    description: 'Rhythmic short stanzas with clear repetition for fast loss convergence.',
    samplePrompt: 'Bright signals ',
    text: `Bright signals fold into the quiet line,
Each weight remembers what the pages teach.
A steady curve descends by small design,
And brings the hidden pattern into reach.

The morning matrix opens row by row,
Through masked attention waiting to align.
Soft probabilities begin to flow,
And turn the rawest token into sign.

No borrowed engine hides behind the frame,
No black-box answer answers in our stead.
Just clear arithmetic and honest aim,
From random noise to meaning clearly read.

Bright signals fold into the quiet line,
Each step refines the structure we have built.
A small transformer tuned by clean design,
With every layer balanced as it tilts.
`.trim(),
  },
  {
    id: 'kotlin-compose',
    name: 'Android Compose',
    domain: 'Mobile',
    description: 'Idiomatic Kotlin and Jetpack Compose UI/ViewModel patterns for mobile training experiments.',
    samplePrompt: '@Composable\nfun ',
    text: `@Composable
fun CounterCard(count: Int, onIncrement: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(text = "Count: $count", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(12.dp))
            Button(onClick = onIncrement) {
                Text("Add One")
            }
        }
    }
}

data class HomeUiState(
    val items: List<String> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null
)

class HomeViewModel : ViewModel() {
    private val _state = MutableStateFlow(HomeUiState())
    val state: StateFlow<HomeUiState> = _state.asStateFlow()

    fun addItem(title: String) {
        if (title.isBlank()) return
        _state.update { it.copy(items = it.items + title.trim()) }
    }
}

@Composable
fun EmptyNotice(message: String) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text(text = message, style = MaterialTheme.typography.bodyMedium)
    }
}
`.trim(),
  },
];

export function splitTrainVal(tokenIds: number[], trainFraction = 0.85): {
  trainIds: number[];
  valIds: number[];
} {
  if (tokenIds.length < 16) {
    return { trainIds: [...tokenIds], valIds: [...tokenIds] };
  }
  const splitIdx = Math.max(8, Math.floor(tokenIds.length * trainFraction));
  return {
    trainIds: tokenIds.slice(0, splitIdx),
    valIds: tokenIds.slice(splitIdx),
  };
}

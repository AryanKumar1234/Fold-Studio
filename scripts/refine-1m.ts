import fs from 'node:fs';
import path from 'node:path';
import { DATASET_PRESETS, splitTrainVal } from '../src/ml/datasets.ts';
import { CharTokenizer } from '../src/ml/tokenizer.ts';
import { FoldTransformer, createSeededRng } from '../src/ml/transformer.ts';
import type { TrainingConfig, TrainingStepMetric } from '../src/ml/types.ts';

const binPath = path.resolve(process.cwd(), 'public/models/fold-core-1m.bin');
const metaPath = path.resolve(process.cwd(), 'src/ml/pretrained-meta.json');
const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

const preset = DATASET_PRESETS[0];
const tokenizer = CharTokenizer.fromCorpus(preset.text);
const fullIds = tokenizer.encode(preset.text);
const { valIds } = splitTrainVal(fullIds, 0.9);
const BLOCK_SIZE = meta.modelConfig.blockSize;

const model = new FoldTransformer(meta.modelConfig);
const binBuf = fs.readFileSync(binPath);
const weightsArr = new Float32Array(binBuf.buffer, binBuf.byteOffset, binBuf.byteLength / 4);
model.loadWeightsBinary(weightsArr);
model.step = 0; // fresh cosine schedule for polish stage
model.tokensSeen = meta.tokensSeen;

const extraSteps = Number(process.env.REFINE_STEPS || 420);
const lr = Number(process.env.REFINE_LR || 0.0008);

const refineCfg: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: lr,
  weightDecay: 0.0005,
  gradClip: 1.0,
  batchSize: 1,
  warmupSteps: 12,
  maxSteps: extraSteps,
  lrSchedule: 'cosine',
  evalInterval: 60,
  sampleInterval: 60,
};

// Cover every Q&A start + body continuation window (stride 36 so answers are fully covered)
const maxStart = Math.max(0, fullIds.length - BLOCK_SIZE - 1);
const windowSet = new Set<number>();
for (let i = 0; i <= maxStart; i += 48) windowSet.add(i);
windowSet.add(maxStart);
for (const m of preset.text.matchAll(/^Q: /gm)) {
  if (typeof m.index === 'number') {
    windowSet.add(Math.min(maxStart, m.index));
    // Also add shifted answer continuation window starting ~32 chars later
    windowSet.add(Math.min(maxStart, m.index + 32));
  }
}
const windows = Array.from(windowSet).sort((a, b) => a - b);

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const rng = createSeededRng(777);
const prevHistory: TrainingStepMetric[] = meta.history;
const stepOffset: number = meta.step;
const newHistory: TrainingStepMetric[] = [...prevHistory];

console.log(
  `Refining Fold Core 1M from step ${stepOffset} (+${extraSteps} steps, lr=${lr}, windows=${windows.length})...`,
);

let epochOrder: number[] = [];
let epochIdx = 0;
const tStart = Date.now();

for (let s = 1; s <= extraSteps; s += 1) {
  if (epochIdx >= epochOrder.length) {
    epochOrder = shuffle(windows, rng);
    epochIdx = 0;
  }
  const start = epochOrder[epochIdx];
  epochIdx += 1;
  const slice = fullIds.slice(start, start + BLOCK_SIZE + 1);

  const t0 = performance.now();
  const res = model.trainStep(slice, refineCfg, rng);
  const ms = performance.now() - t0;

  let valLoss: number | null = null;
  if (s % 60 === 0 || s === extraSteps) {
    valLoss = Number(model.evaluateLoss(valIds, 3, 777).toFixed(4));
    model.lastValLoss = valLoss;
  }

  if (s % 6 === 0 || valLoss !== null) {
    newHistory.push({
      step: stepOffset + s,
      trainLoss: Number(res.loss.toFixed(4)),
      valLoss,
      gradNorm: Number(res.gradNorm.toFixed(4)),
      learningRate: Number(res.lr.toFixed(6)),
      tokensSeen: model.tokensSeen,
      msPerStep: Number(ms.toFixed(1)),
    });
  }

  if (s % 60 === 0 || s === extraSteps) {
    console.log(
      `refine ${s}/${extraSteps} (total ${stepOffset + s}) | train=${res.loss.toFixed(4)} | val=${valLoss?.toFixed(4) ?? '—'} | ${((Date.now() - tStart) / 1000).toFixed(1)}s`,
    );
  }
}

const totalSteps = stepOffset + extraSteps;
model.step = totalSteps;

const fullEval = Number(model.evaluateLoss(fullIds, 12, 1337).toFixed(4));
console.log(`\nPost-refine full-corpus eval loss (12 windows): ${fullEval}`);

const samplePrompts = [
  'Q: Who are you?\nA: ',
  'Q: How does attention work?\nA: ',
  'Q: How do I build an Android screen?\nA: ',
  'Q: Can you run offline?\nA: ',
];

for (const p of samplePrompts) {
  const out = model.generate(p, tokenizer, { maxNewTokens: 58, temperature: 0.15, topK: 2, seed: 42 });
  const answer = out.completion.split(/\n\n|\nQ:/)[0].trim();
  console.log(`\n${p.trim()} -> ${answer}`);
}

const sample = model.generate(preset.samplePrompt, tokenizer, {
  maxNewTokens: 60,
  temperature: 0.15,
  topK: 2,
  seed: 42,
});

const weights = model.exportWeightsBinary();
fs.writeFileSync(binPath, Buffer.from(weights.buffer, weights.byteOffset, weights.byteLength));

const savedTrainCfg: TrainingConfig = {
  ...meta.trainingConfig,
  maxSteps: totalSteps,
};

fs.writeFileSync(
  metaPath,
  JSON.stringify({
    ...meta,
    bytes: weights.byteLength,
    sample: sample.fullText,
    trainingConfig: savedTrainCfg,
    step: totalSteps,
    tokensSeen: model.tokensSeen,
    lastTrainLoss: model.lastTrainLoss,
    lastValLoss: model.lastValLoss,
    history: newHistory,
  }),
  'utf8',
);

console.log(`\nDone in ${((Date.now() - tStart) / 1000).toFixed(1)}s — saved ${totalSteps} steps.`);

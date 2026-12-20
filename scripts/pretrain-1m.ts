import fs from 'node:fs';
import path from 'node:path';
import { DATASET_PRESETS, splitTrainVal } from '../src/ml/datasets.ts';
import { CharTokenizer } from '../src/ml/tokenizer.ts';
import { FoldTransformer, createSeededRng } from '../src/ml/transformer.ts';
import type { ModelConfig, TrainingConfig, TrainingStepMetric } from '../src/ml/types.ts';

const preset = DATASET_PRESETS[0]; // Fold Logic Q&A
const tokenizer = CharTokenizer.fromCorpus(preset.text);
const fullIds = tokenizer.encode(preset.text);
const { valIds } = splitTrainVal(fullIds, 0.9);

const BLOCK_SIZE = 48;

const modelConfig: ModelConfig = {
  name: 'Fold Core 1M',
  slug: 'fold-core-1m',
  vocabSize: tokenizer.vocabSize,
  blockSize: BLOCK_SIZE,
  nLayers: 4,
  nHead: 8,
  nEmbd: 160,
  ffnMult: 3,
  activation: 'gelu',
  seed: 2026,
};

const maxSteps = Number(process.env.PRETRAIN_STEPS || 540);
const learningRate = Number(process.env.PRETRAIN_LR || 0.0014);

const trainingConfig: TrainingConfig = {
  optimizer: 'adamw',
  learningRate,
  weightDecay: 0.001,
  gradClip: 1.0,
  batchSize: 1,
  warmupSteps: 16,
  maxSteps,
  lrSchedule: 'cosine',
  evalInterval: 60,
  sampleInterval: 60,
};

// Build shuffled full-corpus windows so every Q&A start + body chunk is seen evenly every epoch.
const maxStart = Math.max(0, fullIds.length - BLOCK_SIZE - 1);
const windowStartsSet = new Set<number>();
for (let i = 0; i <= maxStart; i += 44) windowStartsSet.add(i);
windowStartsSet.add(maxStart);
for (const m of preset.text.matchAll(/^Q: /gm)) {
  if (typeof m.index === 'number') {
    windowStartsSet.add(Math.min(maxStart, m.index));
  }
}
const windowStarts = Array.from(windowStartsSet).sort((a, b) => a - b);

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const model = new FoldTransformer(modelConfig);
const rng = createSeededRng(2026);
const history: TrainingStepMetric[] = [];

console.log(
  `Training ${modelConfig.name} (${model.parameterCount.toLocaleString()} params, vocab=${tokenizer.vocabSize}, corpus=${fullIds.length} chars, windows=${windowStarts.length}, steps=${maxSteps}, lr=${learningRate})...`,
);

let epochOrder: number[] = [];
let epochIdx = 0;
const tStart = Date.now();

const modelsDir = path.resolve(process.cwd(), 'public/models');
fs.mkdirSync(modelsDir, { recursive: true });
const binPath = path.join(modelsDir, 'fold-core-1m.bin');
const metaPath = path.resolve(process.cwd(), 'src/ml/pretrained-meta.json');

for (let s = 1; s <= maxSteps; s += 1) {
  if (epochIdx >= epochOrder.length) {
    epochOrder = shuffle(windowStarts, rng);
    epochIdx = 0;
  }
  const start = epochOrder[epochIdx];
  epochIdx += 1;
  const slice = fullIds.slice(start, start + BLOCK_SIZE + 1);

  const t0 = performance.now();
  const res = model.trainStep(slice, trainingConfig, rng);
  const ms = performance.now() - t0;

  let valLoss: number | null = null;
  if (s === 1 || s % trainingConfig.evalInterval === 0 || s === maxSteps) {
    valLoss = Number(model.evaluateLoss(valIds, 3, 777).toFixed(4));
    model.lastValLoss = valLoss;
  }

  if (s === 1 || s % 6 === 0 || valLoss !== null) {
    history.push({
      step: s,
      trainLoss: Number(res.loss.toFixed(4)),
      valLoss,
      gradNorm: Number(res.gradNorm.toFixed(4)),
      learningRate: Number(res.lr.toFixed(6)),
      tokensSeen: model.tokensSeen,
      msPerStep: Number(ms.toFixed(1)),
    });
  }

  if (s === 1 || s % 60 === 0 || s === maxSteps) {
    const valStr = valLoss !== null ? valLoss.toFixed(4) : '—';
    console.log(
      `step ${s}/${maxSteps} | train=${res.loss.toFixed(4)} | val=${valStr} | lr=${res.lr.toFixed(5)} | ${((Date.now() - tStart) / 1000).toFixed(1)}s`,
    );
  }
}

// Measure corpus-wide average loss across 10 windows
const fullEvalLoss = Number(model.evaluateLoss(fullIds, 10, 1337).toFixed(4));
console.log(`\nFull-corpus eval loss (10 windows): ${fullEvalLoss}`);

const samplePrompts = [
  'Q: Who are you?\nA: ',
  'Q: How does attention work?\nA: ',
  'Q: How do I build an Android screen?\nA: ',
  'Q: Can you run offline?\nA: ',
];

for (const p of samplePrompts) {
  const out = model.generate(p, tokenizer, { maxNewTokens: 56, temperature: 0.15, topK: 2, seed: 42 });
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

fs.writeFileSync(
  metaPath,
  JSON.stringify({
    presetId: preset.id,
    weightsUrl: '/models/fold-core-1m.bin',
    bytes: weights.byteLength,
    parameterCount: model.parameterCount,
    sample: sample.fullText,
    modelConfig,
    trainingConfig,
    tokenizer: tokenizer.toJSON(),
    step: model.step,
    tokensSeen: model.tokensSeen,
    lastTrainLoss: model.lastTrainLoss,
    lastValLoss: model.lastValLoss,
    history,
  }),
  'utf8',
);

const binMb = (fs.statSync(binPath).size / (1024 * 1024)).toFixed(2);
const metaKb = (fs.statSync(metaPath).size / 1024).toFixed(1);
console.log(`\nCompleted in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
console.log(`Saved ${binPath} (${binMb} MB) and ${metaPath} (${metaKb} KB)`);

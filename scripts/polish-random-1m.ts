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

const model = new FoldTransformer(meta.modelConfig);
const binBuf = fs.readFileSync(binPath);
const weightsArr = new Float32Array(binBuf.buffer, binBuf.byteOffset, binBuf.byteLength / 4);
model.loadWeightsBinary(weightsArr);
model.step = 0; // fresh cosine schedule
model.tokensSeen = meta.tokensSeen;

const extraSteps = Number(process.env.POLISH_STEPS || 420);
const lr = Number(process.env.POLISH_LR || 0.0005);

const cfg: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: lr,
  weightDecay: 0.005,
  gradClip: 1.0,
  batchSize: 1,
  warmupSteps: 10,
  maxSteps: extraSteps,
  lrSchedule: 'cosine',
  evalInterval: 60,
  sampleInterval: 60,
};

const rng = createSeededRng(2027);
const prevHistory: TrainingStepMetric[] = meta.history;
const stepOffset: number = meta.step;
const newHistory: TrainingStepMetric[] = [...prevHistory];
const tStart = Date.now();

console.log(
  `Random-offset polish Fold Core 1M from step ${stepOffset} (+${extraSteps} steps, lr=${lr}, wd=0.005)...`,
);

for (let s = 1; s <= extraSteps; s += 1) {
  // Pass the ENTIRE corpus so trainStep picks a uniformly random offset every single step!
  const t0 = performance.now();
  const res = model.trainStep(fullIds, cfg, rng);
  const ms = performance.now() - t0;

  let valLoss: number | null = null;
  if (s % 60 === 0 || s === extraSteps) {
    valLoss = Number(model.evaluateLoss(valIds, 4, 777).toFixed(4));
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
      `polish ${s}/${extraSteps} (total ${stepOffset + s}) | train=${res.loss.toFixed(4)} | val=${valLoss?.toFixed(4) ?? '—'} | ${((Date.now() - tStart) / 1000).toFixed(1)}s`,
    );
  }
}

const totalSteps = stepOffset + extraSteps;
model.step = totalSteps;

const fullEval = Number(model.evaluateLoss(fullIds, 12, 1337).toFixed(4));
console.log(`\nPost-polish full-corpus eval loss (12 random windows): ${fullEval}`);

const samplePrompts = [
  'Q: Who are you?\nA: ',
  'Q: How does attention work?\nA: ',
  'Q: How do I build an Android screen?\nA: ',
  'Q: Can you run offline?\nA: ',
];

for (const p of samplePrompts) {
  const out = model.generate(p, tokenizer, { maxNewTokens: 68, temperature: 0.15, topK: 2, seed: 42 });
  const answer = out.completion.split(/\n\n|\nQ:/)[0].trim();
  console.log(`\n${p.trim()} -> ${answer}`);
}

const sample = model.generate(preset.samplePrompt, tokenizer, {
  maxNewTokens: 68,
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

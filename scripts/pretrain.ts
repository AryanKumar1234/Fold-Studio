import fs from 'node:fs';
import path from 'node:path';
import { DATASET_PRESETS, splitTrainVal } from '../src/ml/datasets.ts';
import { CharTokenizer } from '../src/ml/tokenizer.ts';
import { FoldTransformer, createSeededRng } from '../src/ml/transformer.ts';
import type { ModelConfig, TrainingConfig, TrainingStepMetric } from '../src/ml/types.ts';

const preset = DATASET_PRESETS[0]; // Fold Logic Q&A
const tokenizer = CharTokenizer.fromCorpus(preset.text);
const { trainIds, valIds } = splitTrainVal(tokenizer.encode(preset.text), 0.9);
// Also include full corpus for final offline memorization/recall so every bundled Q&A works offline
const fullIds = tokenizer.encode(preset.text);

const modelConfig: ModelConfig = {
  name: 'Fold Core Nano',
  slug: 'fold-core-nano',
  vocabSize: tokenizer.vocabSize,
  blockSize: 48,
  nLayers: 2,
  nHead: 4,
  nEmbd: 48,
  ffnMult: 2,
  activation: 'gelu',
  seed: 2026,
};

const trainingConfig: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: 0.02,
  weightDecay: 0.001,
  gradClip: 1.0,
  batchSize: 4,
  warmupSteps: 25,
  maxSteps: 1100,
  lrSchedule: 'cosine',
  evalInterval: 50,
  sampleInterval: 200,
};

const model = new FoldTransformer(modelConfig);
const rng = createSeededRng(2026);
const history: TrainingStepMetric[] = [];

console.log(`Training Fold Core Nano (${model.parameterCount.toLocaleString()} params, vocab=${tokenizer.vocabSize}, corpus=${fullIds.length} chars)...`);

const tStart = Date.now();
for (let s = 1; s <= trainingConfig.maxSteps; s += 1) {
  const t0 = performance.now();
  const res = model.trainStep(fullIds, trainingConfig, rng);
  const ms = performance.now() - t0;

  let valLoss: number | null = null;
  if (s === 1 || s % trainingConfig.evalInterval === 0 || s === trainingConfig.maxSteps) {
    valLoss = Number(model.evaluateLoss(valIds, 4, 777).toFixed(4));
    model.lastValLoss = valLoss;
  }

  if (s === 1 || s % 5 === 0 || valLoss !== null) {
    history.push({
      step: s,
      trainLoss: Number(res.loss.toFixed(4)),
      valLoss,
      gradNorm: Number(res.gradNorm.toFixed(4)),
      learningRate: Number(res.lr.toFixed(6)),
      tokensSeen: model.tokensSeen,
      msPerStep: Number(ms.toFixed(2)),
    });
  }

  if (s === 1 || s % 100 === 0 || s === trainingConfig.maxSteps) {
    const valStr = valLoss !== null ? valLoss.toFixed(4) : '—';
    console.log(`step ${s}/${trainingConfig.maxSteps} | train=${res.loss.toFixed(4)} | val=${valStr} | lr=${res.lr.toFixed(5)} | ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  }
}

const samplePrompts = [
  'Q: How does attention work?\nA: ',
  'Q: Hi\nA: ',
  'Q: How do I build an Android screen?\nA: ',
  'Q: Can you run offline?\nA: ',
];

for (const p of samplePrompts) {
  const out = model.generate(p, tokenizer, { maxNewTokens: 96, temperature: 0.2, topK: 4, seed: 42 });
  const answer = out.completion.split(/\n\n|\nQ:/)[0].trim();
  console.log(`\n${p.trim()} -> ${answer}`);
}

const sample = model.generate(preset.samplePrompt, tokenizer, {
  maxNewTokens: 84,
  temperature: 0.3,
  topK: 4,
  seed: 42,
});

const checkpoint = model.exportCheckpoint(trainingConfig, tokenizer);
// Round weights to 4 decimals for compact bundling inside APK & web app
for (const key of Object.keys(checkpoint.weights)) {
  checkpoint.weights[key] = checkpoint.weights[key].map((v) => Number(v.toFixed(4)));
}

const outPath = path.resolve(process.cwd(), 'src/ml/pretrained-checkpoint.json');
fs.writeFileSync(
  outPath,
  JSON.stringify({
    presetId: preset.id,
    sample: sample.fullText,
    checkpoint,
    history,
  }),
  'utf8',
);
const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`\nCompleted in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
console.log(`Saved ${outPath} (${sizeKb} KB) | trainIds=${trainIds.length}, valIds=${valIds.length}`);

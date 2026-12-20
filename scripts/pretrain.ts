import fs from 'node:fs';
import path from 'node:path';
import { DATASET_PRESETS, splitTrainVal } from '../src/ml/datasets.ts';
import { CharTokenizer } from '../src/ml/tokenizer.ts';
import { FoldTransformer, createSeededRng } from '../src/ml/transformer.ts';
import type { ModelConfig, TrainingConfig, TrainingStepMetric } from '../src/ml/types.ts';

const preset = DATASET_PRESETS[0]; // Fold Logic Q&A
const tokenizer = CharTokenizer.fromCorpus(preset.text);
const { trainIds, valIds } = splitTrainVal(tokenizer.encode(preset.text), 0.85);

const modelConfig: ModelConfig = {
  name: 'Fold Core Nano',
  slug: 'fold-core-nano',
  vocabSize: tokenizer.vocabSize,
  blockSize: 32,
  nLayers: 2,
  nHead: 4,
  nEmbd: 32,
  ffnMult: 2,
  activation: 'gelu',
  seed: 2026,
};

const trainingConfig: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: 0.01,
  weightDecay: 0.01,
  gradClip: 1.0,
  batchSize: 4,
  warmupSteps: 12,
  maxSteps: 360,
  lrSchedule: 'cosine',
  evalInterval: 15,
  sampleInterval: 60,
};

const model = new FoldTransformer(modelConfig);
const rng = createSeededRng(2026);
const history: TrainingStepMetric[] = [];

const tStart = Date.now();
for (let s = 1; s <= trainingConfig.maxSteps; s += 1) {
  const t0 = performance.now();
  const res = model.trainStep(trainIds, trainingConfig, rng);
  const ms = performance.now() - t0;

  let valLoss: number | null = null;
  if (s === 1 || s % trainingConfig.evalInterval === 0 || s === trainingConfig.maxSteps) {
    valLoss = Number(model.evaluateLoss(valIds, 4, 777).toFixed(4));
    model.lastValLoss = valLoss;
  }

  // Record every 3rd step plus eval steps to keep bundled JSON compact and smooth
  if (s === 1 || s % 3 === 0 || valLoss !== null) {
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

  if (s === 1 || s % 60 === 0 || s === trainingConfig.maxSteps) {
    const valStr = valLoss !== null ? valLoss.toFixed(4) : '—';
    console.log(`step ${s}/${trainingConfig.maxSteps} | train=${res.loss.toFixed(4)} | val=${valStr} | lr=${res.lr.toFixed(5)}`);
  }
}

const sample = model.generate(preset.samplePrompt, tokenizer, {
  maxNewTokens: 72,
  temperature: 0.6,
  topK: 6,
  seed: 42,
});
console.log(`Completed in ${((Date.now() - tStart) / 1000).toFixed(2)}s`);
console.log('Sample:', JSON.stringify(sample.fullText));

const checkpoint = model.exportCheckpoint(trainingConfig, tokenizer);
// Round weights to 4 decimals for compact bundling (~170KB vs ~260KB)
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
console.log(`Saved ${outPath} (${sizeKb} KB)`);

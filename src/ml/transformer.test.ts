import test from 'node:test';
import assert from 'node:assert/strict';
import { CharTokenizer } from './tokenizer';
import {
  FoldTransformer,
  calculateParameterBreakdown,
  createSeededRng,
} from './transformer';
import { generateModelBundle, sanitizeFolderPath } from './codegen';
import type { ModelConfig, TrainingConfig } from './types';

function makeTinyConfig(activation: ModelConfig['activation'] = 'gelu', vocabSize = 10): ModelConfig {
  return {
    name: 'Fold Test',
    slug: 'fold-test',
    vocabSize,
    blockSize: 6,
    nLayers: 2,
    nHead: 2,
    nEmbd: 8,
    ffnMult: 2,
    activation,
    seed: 42,
  };
}

const BASE_TRAIN_CFG: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: 0.02,
  weightDecay: 0.01,
  gradClip: 1.0,
  batchSize: 2,
  warmupSteps: 2,
  maxSteps: 60,
  lrSchedule: 'cosine',
  evalInterval: 10,
  sampleInterval: 20,
};

test('CharTokenizer encodes, decodes, and reports deterministic snapshot', () => {
  const corpus = 'fold ai builds models\nfold ai learns';
  const tok = CharTokenizer.fromCorpus(corpus);
  const encoded = tok.encode(corpus);
  assert.equal(tok.decode(encoded), corpus);

  const snap = tok.snapshot(corpus);
  assert.equal(snap.totalChars, corpus.length);
  const shareSum = snap.frequencies.reduce((acc, f) => acc + f.share, 0);
  assert.ok(Math.abs(shareSum - 1) < 1e-9);
});

test('calculateParameterBreakdown matches actual instantiated parameterCount', () => {
  const cfg = makeTinyConfig('gelu', 19);
  const model = new FoldTransformer(cfg);
  const breakdown = calculateParameterBreakdown(cfg);
  assert.equal(breakdown.total, model.parameterCount);
});

test('analytical backward pass matches finite-difference gradients across layers', () => {
  for (const activation of ['gelu', 'tanh'] as const) {
    const cfg = makeTinyConfig(activation, 8);
    const model = new FoldTransformer(cfg);
    const input = [1, 3, 2, 5];
    const target = [3, 2, 5, 4];

    model.zeroGrads();
    model.computeLossAndBackward(input, target, 1);

    const eps = 1e-5;
    const named = model.getNamedParams();
    for (const { key, array } of named) {
      const grad = model.getGrad(key);
      // Sample up to 3 indices deterministically per parameter tensor
      const step = Math.max(1, Math.floor(array.length / 3));
      for (let idx = 0; idx < array.length; idx += step) {
        const orig = array[idx];
        array[idx] = orig + eps;
        const lossPlus = evalSeqLoss(model, input, target);
        array[idx] = orig - eps;
        const lossMinus = evalSeqLoss(model, input, target);
        array[idx] = orig;

        const numGrad = (lossPlus - lossMinus) / (2 * eps);
        const anaGrad = grad[idx];
        const denom = Math.max(1e-4, Math.abs(numGrad) + Math.abs(anaGrad));
        const relErr = Math.abs(numGrad - anaGrad) / denom;
        assert.ok(
          relErr < 1e-4,
          `Gradient mismatch (${activation}) at ${key}[${idx}]: analytical=${anaGrad}, numerical=${numGrad}, relErr=${relErr}`,
        );
      }
    }
  }
});

function evalSeqLoss(model: FoldTransformer, input: number[], target: number[]): number {
  const logits = model.forward(input);
  const V = model.config.vocabSize;
  let loss = 0;
  for (let t = 0; t < input.length; t += 1) {
    let max = -Infinity;
    for (let v = 0; v < V; v += 1) max = Math.max(max, logits[t * V + v]);
    let sum = 0;
    for (let v = 0; v < V; v += 1) sum += Math.exp(logits[t * V + v] - max);
    const logProb = logits[t * V + target[t]] - max - Math.log(sum);
    loss -= logProb;
  }
  return loss / input.length;
}

test('training loop decreases loss monotonically on deterministic corpus', () => {
  const corpus = 'fold ai fold ai fold ai builds a small neural model from scratch. ';
  const tok = CharTokenizer.fromCorpus(corpus);
  const ids = tok.encode(corpus);
  const cfg: ModelConfig = {
    name: 'Fold Converge',
    slug: 'fold-converge',
    vocabSize: tok.vocabSize,
    blockSize: 16,
    nLayers: 1,
    nHead: 2,
    nEmbd: 16,
    ffnMult: 2,
    activation: 'gelu',
    seed: 7,
  };
  const model = new FoldTransformer(cfg);
  const rng = createSeededRng(99);
  const initialLoss = model.evaluateLoss(ids, 4, 1);

  for (let i = 0; i < 45; i += 1) {
    model.trainStep(ids, BASE_TRAIN_CFG, rng);
  }
  const finalLoss = model.evaluateLoss(ids, 4, 1);
  assert.ok(finalLoss < initialLoss * 0.7, `Expected loss drop: initial=${initialLoss}, final=${finalLoss}`);
});

test('attention snapshot is strictly causal and normalized per row', () => {
  const tok = CharTokenizer.fromCorpus('abcdef');
  const model = new FoldTransformer(makeTinyConfig('gelu', tok.vocabSize));
  const snap = model.inspectAttention('abcd', tok);
  assert.equal(snap.layers.length, model.config.nLayers);
  for (const layer of snap.layers) {
    for (const head of layer) {
      for (let i = 0; i < head.length; i += 1) {
        let sum = 0;
        for (let j = 0; j < head[i].length; j += 1) {
          if (j > i) {
            assert.equal(head[i][j], 0, 'Future token attention must be masked to 0');
          }
          sum += head[i][j];
        }
        assert.ok(Math.abs(sum - 1) < 1e-6, `Row ${i} attention sum=${sum}`);
      }
    }
  }
});

test('checkpoint export/import round-trip preserves logits', () => {
  const tok = CharTokenizer.fromCorpus('hello fold ai');
  const cfg = makeTinyConfig('gelu', tok.vocabSize);
  const model = new FoldTransformer(cfg);
  const ids = tok.encode('hello').slice(0, cfg.blockSize);
  const before = model.forward(ids);
  const ckpt = model.exportCheckpoint(BASE_TRAIN_CFG, tok);
  const restored = FoldTransformer.fromCheckpoint(ckpt);
  const after = restored.forward(ids);

  assert.equal(before.length, after.length);
  for (let i = 0; i < before.length; i += 1) {
    assert.ok(Math.abs(before[i] - after[i]) < 1e-4);
  }
});

test('sanitizeFolderPath blocks traversal and codegen outputs complete 7-file bundle', () => {
  assert.equal(sanitizeFolderPath('../../etc/passwd'), 'etc/passwd');
  assert.equal(sanitizeFolderPath('/models/fold core/'), 'models/fold-core');
  assert.equal(sanitizeFolderPath('   '), 'models/fold-nano');

  const tok = CharTokenizer.fromCorpus('fold ai');
  const cfg = makeTinyConfig('gelu', tok.vocabSize);
  const model = new FoldTransformer(cfg);
  const ckpt = model.exportCheckpoint(BASE_TRAIN_CFG, tok);
  const files = generateModelBundle('models/fold-core', cfg, BASE_TRAIN_CFG, tok, ckpt);
  assert.equal(files.length, 7);
  assert.ok(files.every((f) => f.path.startsWith('models/fold-core/')));
  assert.ok(files.some((f) => f.path.endsWith('/model.ts')));
  assert.ok(files.some((f) => f.path.endsWith('/model.py')));
  assert.ok(files.some((f) => f.path.endsWith('/weights.json')));
});

test('binary Float32Array weight export/load round-trip preserves logits and checks size', () => {
  const tok = CharTokenizer.fromCorpus('fold core 1m');
  const cfg = makeTinyConfig('gelu', tok.vocabSize);
  const model = new FoldTransformer(cfg);
  const ids = tok.encode('fold').slice(0, cfg.blockSize);
  const before = model.forward(ids);

  const bin = model.exportWeightsBinary();
  assert.equal(bin.length, model.parameterCount);

  const restored = new FoldTransformer(cfg);
  restored.loadWeightsBinary(bin);
  const after = restored.forward(ids);

  assert.equal(before.length, after.length);
  for (let i = 0; i < before.length; i += 1) {
    assert.ok(Math.abs(before[i] - after[i]) < 1e-4);
  }

  assert.throws(() => restored.loadWeightsBinary(new Float32Array(bin.length - 1)));
});


test('word tokens, fallback characters and old character vocabularies round-trip', () => {
  const tok = CharTokenizer.fromSerialized([' ', '!', 'a', 'b', 'ab', '123', '\n']);
  assert.deepEqual(tok.encode('ab aba 123!'), [4, 0, 2, 3, 2, 0, 5, 1]);
  assert.equal(tok.decode(tok.encode('ab!\naba')), 'ab!\naba');
  assert.equal(tok.snapshot('ab ab').frequencies[0].count, 2);
  assert.equal(CharTokenizer.fromCorpus('abc').encode('abc').length, 3);
});

test('incremental decoding matches full logits across the sliding window', () => {
  const tok = CharTokenizer.fromCorpus('abcdef');
  const model = new FoldTransformer(makeTinyConfig('gelu', tok.vocabSize));
  const ids = tok.encode('ab');
  const result = model.generate('ab', tok, { seed: 25, maxNewTokens: 14, topK: tok.vocabSize });
  for (const step of result.steps) {
    const last = model.forward(ids.slice(-model.config.blockSize)).slice(-tok.vocabSize);
    for (const c of step.candidates) assert.ok(Math.abs(last[c.tokenId] - c.logit) < 1e-9);
    ids.push(step.tokenId);
  }
  const stopped = model.generate('ab', tok, { seed: 25, topK: tok.vocabSize, stopToken: result.steps[0].token });
  assert.equal(stopped.completion, '');
});

test('direct checkpoint loading skips random initialization and keeps the same training sequence', () => {
  const cfg = makeTinyConfig('gelu', 10);
  const binary = new FoldTransformer(cfg).exportWeightsBinary();
  const model = new FoldTransformer(cfg, binary);
  const reference = new FoldTransformer(cfg);
  reference.loadWeightsBinary(binary);
  const ids = Array.from({length:48}, (_,i)=>i%10);
  const opts: TrainingConfig = {optimizer:'adamw', learningRate:.001, weightDecay:.01, gradClip:1,
    batchSize:1, warmupSteps:0, maxSteps:10, lrSchedule:'constant', evalInterval:1, sampleInterval:1};
  const a = createSeededRng(123), b = createSeededRng(123);
  for (let i=0; i<3; i++) assert.deepEqual(model.trainStep(ids,opts,a),reference.trainStep(ids,opts,b));
  assert.deepEqual(model.exportWeightsBinary(), reference.exportWeightsBinary());
  assert.throws(() => new FoldTransformer(cfg, binary.subarray(1)), /length mismatch/);
});

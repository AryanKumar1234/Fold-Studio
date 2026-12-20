import { FoldTransformer, createSeededRng } from './transformer';
import { CharTokenizer } from './tokenizer';
import { PRETRAINED_META as meta } from './pretrained';
import { splitTrainVal } from './datasets';
import { support } from './corePreset';
import { answerLocal } from './localChat';
import { generateModelBundle } from './codegen';
import type { ModelConfig, TrainingConfig, TrainingStepMetric, CheckpointData } from './types';

let model: FoldTransformer;
let tokenizer: CharTokenizer;
let rng: () => number;
let dataset: ReturnType<typeof splitTrainVal>;
let checked = false;

// One owner for weights, moments and the sampling sequence. Only small
// snapshots cross the thread boundary, even during continuous training.
const actions = {
  init({config, chars, weights}: {config: ModelConfig; chars: string[]; weights?: Float32Array}) {
    tokenizer = CharTokenizer.fromSerialized(chars);
    if (weights && !weights.every(Number.isFinite)) throw Error('Invalid checkpoint');
    model = new FoldTransformer(config, weights);
    rng = createSeededRng(config.seed);
    checked = !!weights;
    if (weights) {
      model.step = meta.step;
      model.tokensSeen = meta.tokensSeen;
      model.lastTrainLoss = meta.lastTrainLoss;
      model.lastValLoss = meta.lastValLoss;
    }
    return model.exportWeightStats();
  },
  train({corpus, cfg, prompt, final}: {corpus?: string; cfg: TrainingConfig; prompt: string; final: boolean}) {
    if (corpus !== undefined) dataset = splitTrainVal(tokenizer.encode(corpus));
    if (dataset.trainIds.length < 2) throw Error('Add at least two tokens to the dataset before training.');
    checked = false;
    const start = performance.now();
    const result = model.trainStep(dataset.trainIds, cfg, rng);
    const msPerStep = performance.now() - start;
    const {step, tokensSeen} = model;
    let valLoss: number | null = null;
    if (step === 1 || step % cfg.evalInterval === 0) {
      valLoss = model.evaluateLoss(dataset.valIds, 4, 777);
      model.lastValLoss = valLoss;
    }
    const metric: TrainingStepMetric = {step, tokensSeen, msPerStep, valLoss,
      trainLoss: result.loss, gradNorm: result.gradNorm, learningRate: result.lr};
    const sample = step % cfg.sampleInterval === 0 || final
      ? model.generate(prompt, tokenizer, {maxNewTokens: 56, temperature: 0.7, topK: 6, seed: 42 + step,
          stopToken: tokenizer.useWords ? '\n' : undefined}).fullText : null;
    return {metric, sample, stats: final || step % 10 === 0 ? model.exportWeightStats() : null};
  },
  stats(_: null) { return model.exportWeightStats(); },
  chat({text, temperature, qa, useLessons}: {text: string; temperature: number; qa: boolean; useLessons: boolean}) {
    if (checked && useLessons) return {...answerLocal(model, tokenizer, text, temperature, support), step:model.step};
    const result = model.generate(qa ? 'Q: '+text+'\nA: ' : text, tokenizer, {
      maxNewTokens: 64, temperature, topK: 3, seed: 42, stopToken: tokenizer.useWords ? '\n' : undefined,
    });
    const reply = qa ? result.completion.split(/\n\s*\n|\nQ:/)[0] : result.completion;
    return {content:reply.trim() || '(empty response — try training a few more steps)', step:model.step};
  },
  generate({prompt, maxNewTokens, temperature, topK}: {prompt:string; maxNewTokens:number; temperature:number; topK:number}) {
    return {generation:model.generate(prompt, tokenizer, {maxNewTokens, temperature, topK,
      stopToken: tokenizer.useWords ? '\n' : undefined}), attention:model.inspectAttention(prompt, tokenizer)};
  },
  inspect(text:string) { return model.inspectAttention(text, tokenizer); },
  bundle({folder, cfg}: {folder:string; cfg:TrainingConfig}) {
    const large = model.parameterCount > 200_000;
    const checkpoint: CheckpointData = large ? {
      format:'fold-ai-checkpoint-v1', createdAt:new Date().toISOString(), modelConfig:model.config,
      trainingConfig:cfg, tokenizer:tokenizer.toJSON(), step:model.step, tokensSeen:model.tokensSeen,
      lastTrainLoss:model.lastTrainLoss, lastValLoss:model.lastValLoss, weights:{},
    } : model.exportCheckpoint(cfg, tokenizer);
    return generateModelBundle(folder, model.config, cfg, tokenizer, checkpoint,
      large ? {url:meta.weightsUrl, bytes:model.parameterCount * 4} : undefined);
  }
};

export type Actions = typeof actions;
self.onmessage = ({data}: MessageEvent<{id:number; op:keyof Actions; payload:unknown}>) => {
  const {id, op, payload} = data;
  try {
    self.postMessage({id, value:actions[op](payload as never)});
  } catch (error) {
    self.postMessage({id, error:error instanceof Error ? error.message : 'Model operation failed'});
  }
};

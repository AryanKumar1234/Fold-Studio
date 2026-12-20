import rawMeta from './pretrained-meta.json';
import type { ModelConfig, TrainingConfig, TrainingStepMetric } from './types';

export interface PretrainedMeta {
  presetId: string;
  weightsUrl: string;
  bytes: number;
  parameterCount: number;
  sample: string;
  modelConfig: ModelConfig;
  trainingConfig: TrainingConfig;
  tokenizer: {
    chars: string[];
  };
  step: number;
  tokensSeen: number;
  lastTrainLoss: number | null;
  lastValLoss: number | null;
  history: TrainingStepMetric[];
}

export const PRETRAINED_META = rawMeta as unknown as PretrainedMeta;

export async function fetchPretrainedWeights(url: string): Promise<Float32Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load model weights (${res.status}) from ${url}`);
  }
  const buffer = await res.arrayBuffer();
  return new Float32Array(buffer);
}

import rawBundle from './pretrained-checkpoint.json';
import type { CheckpointData, TrainingStepMetric } from './types';

export interface PretrainedBundle {
  presetId: string;
  sample: string;
  checkpoint: CheckpointData;
  history: TrainingStepMetric[];
}

export const PRETRAINED_BUNDLE = rawBundle as unknown as PretrainedBundle;

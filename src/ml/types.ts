export type ActivationType = 'gelu' | 'relu' | 'tanh';
export type OptimizerType = 'adamw' | 'sgd';
export type LRScheduleType = 'cosine' | 'constant';

export interface ModelConfig {
  name: string;
  slug: string;
  vocabSize: number;
  blockSize: number;
  nLayers: number;
  nHead: number;
  nEmbd: number;
  ffnMult: number;
  activation: ActivationType;
  seed: number;
}

export interface TrainingConfig {
  optimizer: OptimizerType;
  learningRate: number;
  weightDecay: number;
  gradClip: number;
  batchSize: number;
  warmupSteps: number;
  maxSteps: number;
  lrSchedule: LRScheduleType;
  evalInterval: number;
  sampleInterval: number;
}

export interface ParameterBreakdownItem {
  group: string;
  shape: string;
  count: number;
  percent: number;
}

export interface TrainingStepMetric {
  step: number;
  trainLoss: number;
  valLoss: number | null;
  gradNorm: number;
  learningRate: number;
  tokensSeen: number;
  msPerStep: number;
}

export interface AttentionSnapshot {
  tokens: string[];
  tokenIds: number[];
  layers: number[][][][]; // [layer][head][query][key]
}

export interface TokenCandidate {
  tokenId: number;
  token: string;
  logit: number;
  probability: number;
}

export interface GenerationStepInfo {
  tokenId: number;
  token: string;
  probability: number;
  candidates: TokenCandidate[];
}

export interface GenerationResult {
  prompt: string;
  completion: string;
  fullText: string;
  steps: GenerationStepInfo[];
}

export interface TokenizerSnapshot {
  chars: string[];
  unkId: number;
  totalChars: number;
  frequencies: Array<{ char: string; id: number; count: number; share: number }>;
}

export interface CheckpointData {
  format: 'fold-ai-checkpoint-v1';
  createdAt: string;
  modelConfig: ModelConfig;
  trainingConfig: TrainingConfig;
  tokenizer: { chars: string[] };
  step: number;
  tokensSeen: number;
  lastTrainLoss: number | null;
  lastValLoss: number | null;
  weights: Record<string, number[]>;
}

export interface GeneratedFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export interface DatasetPreset {
  id: string;
  name: string;
  domain: string;
  description: string;
  samplePrompt: string;
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: string;
  mode?: 'assistant' | 'local';
  step?: number;
  temperature?: number;
  streaming?: boolean;
  limited?: boolean;
  interrupted?: boolean;
  deviceClock?: boolean;
  subject?: import('../chat/context').Subject;
  lookup?: import('../chat/live').LookupState;
  sources?: import("../chat/answers").Source[];
  checkedAt?: number;
  error?: boolean;
}

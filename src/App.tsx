import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Database,
  GitFork,
  Layers,
  Menu,
  Terminal,
  X,
} from 'lucide-react';
import { DATASET_PRESETS, splitTrainVal } from './ml/datasets';
import { CharTokenizer } from './ml/tokenizer';
import { FoldTransformer, createSeededRng, slugifyModelName } from './ml/transformer';
import { generateModelBundle } from './ml/codegen';
import { TrainingView } from './components/TrainingView';
import { ArchitectureView } from './components/ArchitectureView';
import { DatasetView } from './components/DatasetView';
import { PlaygroundView } from './components/PlaygroundView';
import { RepositoryView } from './components/RepositoryView';
import type {
  AttentionSnapshot,
  GenerationResult,
  ModelConfig,
  TrainingConfig,
  TrainingStepMetric,
} from './ml/types';

type NavTab = 'training' | 'architecture' | 'dataset' | 'playground' | 'repository';

const DEFAULT_PRESET = DATASET_PRESETS[0];

const DEFAULT_TRAINING_CONFIG: TrainingConfig = {
  optimizer: 'adamw',
  learningRate: 0.008,
  weightDecay: 0.01,
  gradClip: 1.0,
  batchSize: 2,
  warmupSteps: 8,
  maxSteps: 180,
  lrSchedule: 'cosine',
  evalInterval: 10,
  sampleInterval: 20,
};

function makeInitialModelConfig(vocabSize: number): ModelConfig {
  return {
    name: 'Fold Core Nano',
    slug: 'fold-core-nano',
    vocabSize,
    blockSize: 32,
    nLayers: 2,
    nHead: 4,
    nEmbd: 32,
    ffnMult: 2,
    activation: 'gelu',
    seed: 2026,
  };
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Activity }> = [
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'dataset', label: 'Dataset', icon: Database },
  { id: 'playground', label: 'Playground', icon: Terminal },
  { id: 'repository', label: 'Repository', icon: GitFork },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('training');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [presetId, setPresetId] = useState<string>(DEFAULT_PRESET.id);
  const [corpus, setCorpus] = useState<string>(() => {
    try {
      return window.localStorage.getItem('fold_studio_corpus') || DEFAULT_PRESET.text;
    } catch {
      return DEFAULT_PRESET.text;
    }
  });

  const tokenizer = useMemo(() => CharTokenizer.fromCorpus(corpus), [corpus]);
  const { trainIds, valIds } = useMemo(
    () => splitTrainVal(tokenizer.encode(corpus), 0.85),
    [tokenizer, corpus],
  );

  const [modelConfig, setModelConfig] = useState<ModelConfig>(() =>
    makeInitialModelConfig(CharTokenizer.fromCorpus(corpus).vocabSize),
  );
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>(DEFAULT_TRAINING_CONFIG);
  const [targetFolder, setTargetFolder] = useState<string>('models/fold-core-nano');

  const modelRef = useRef<FoldTransformer>(new FoldTransformer(makeInitialModelConfig(tokenizer.vocabSize)));
  const rngRef = useRef<() => number>(createSeededRng(2026));
  const timerRef = useRef<number | null>(null);
  const isTrainingRef = useRef(false);

  const [isTraining, setIsTraining] = useState(false);
  const [step, setStep] = useState(0);
  const [tokensSeen, setTokensSeen] = useState(0);
  const [lastTrainLoss, setLastTrainLoss] = useState<number | null>(null);
  const [lastValLoss, setLastValLoss] = useState<number | null>(null);
  const [history, setHistory] = useState<TrainingStepMetric[]>([]);
  const [liveSample, setLiveSample] = useState('');
  const [weightStats, setWeightStats] = useState(() => modelRef.current.exportWeightStats());

  const [prompt, setPrompt] = useState(DEFAULT_PRESET.samplePrompt);
  const [temperature, setTemperature] = useState(0.75);
  const [topK, setTopK] = useState(8);
  const [maxNewTokens, setMaxNewTokens] = useState(64);
  const [generation, setGeneration] = useState<GenerationResult | null>(null);
  const [attention, setAttention] = useState<AttentionSnapshot | null>(null);

  const [ghConnected, setGhConnected] = useState(false);
  const [ghLogin, setGhLogin] = useState<string | null>(null);
  const [bundleVersion, setBundleVersion] = useState(0);

  // Persist corpus edits locally
  useEffect(() => {
    try {
      window.localStorage.setItem('fold_studio_corpus', corpus);
    } catch {
      // Ignore storage quota errors
    }
  }, [corpus]);

  // Keep modelConfig.vocabSize synced when corpus changes
  useEffect(() => {
    setModelConfig((prev) =>
      prev.vocabSize === tokenizer.vocabSize ? prev : { ...prev, vocabSize: tokenizer.vocabSize },
    );
  }, [tokenizer.vocabSize]);

  const stopLoop = useCallback(() => {
    isTrainingRef.current = false;
    setIsTraining(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const syncModelSnapshot = useCallback(
    (forceSample = false) => {
      const m = modelRef.current;
      setStep(m.step);
      setTokensSeen(m.tokensSeen);
      setLastTrainLoss(m.lastTrainLoss);
      setLastValLoss(m.lastValLoss);
      setWeightStats(m.exportWeightStats());
      if (forceSample || (m.step > 0 && m.step % trainingConfig.sampleInterval === 0)) {
        const res = m.generate(prompt, tokenizer, { maxNewTokens: 56, temperature: 0.7, topK: 6, seed: 42 + m.step });
        setLiveSample(res.fullText);
      }
    },
    [prompt, tokenizer, trainingConfig.sampleInterval],
  );

  const runSingleStep = useCallback(
    (forceSample = false) => {
      const m = modelRef.current;
      if (m.config.vocabSize !== tokenizer.vocabSize) {
        const rebuiltCfg = { ...modelConfig, vocabSize: tokenizer.vocabSize };
        modelRef.current = new FoldTransformer(rebuiltCfg);
        rngRef.current = createSeededRng(rebuiltCfg.seed);
      }
      const activeModel = modelRef.current;
      const t0 = performance.now();
      const res = activeModel.trainStep(trainIds, trainingConfig, rngRef.current);
      const ms = performance.now() - t0;

      let valLoss: number | null = null;
      if (activeModel.step === 1 || activeModel.step % trainingConfig.evalInterval === 0) {
        valLoss = activeModel.evaluateLoss(valIds, 4, 777);
        activeModel.lastValLoss = valLoss;
      }

      const metric: TrainingStepMetric = {
        step: activeModel.step,
        trainLoss: res.loss,
        valLoss,
        gradNorm: res.gradNorm,
        learningRate: res.lr,
        tokensSeen: activeModel.tokensSeen,
        msPerStep: ms,
      };
      setHistory((prev) => [...prev, metric]);
      syncModelSnapshot(forceSample);
      return metric;
    },
    [modelConfig, syncModelSnapshot, tokenizer.vocabSize, trainIds, trainingConfig, valIds],
  );

  const rebuildModel = useCallback(
    (overrideCfg?: ModelConfig) => {
      stopLoop();
      const nextCfg: ModelConfig = {
        ...(overrideCfg ?? modelConfig),
        vocabSize: tokenizer.vocabSize,
      };
      setModelConfig(nextCfg);
      modelRef.current = new FoldTransformer(nextCfg);
      rngRef.current = createSeededRng(nextCfg.seed);
      setStep(0);
      setTokensSeen(0);
      setLastTrainLoss(null);
      setLastValLoss(null);
      setHistory([]);
      setLiveSample('');
      setGeneration(null);
      setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
      setWeightStats(modelRef.current.exportWeightStats());
      setBundleVersion((v) => v + 1);
    },
    [modelConfig, prompt, stopLoop, tokenizer],
  );

  // Initialize initial attention view once
  useEffect(() => {
    setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chunked non-blocking training loop
  const runTick = useCallback(() => {
    if (!isTrainingRef.current) return;
    if (modelRef.current.step >= trainingConfig.maxSteps) {
      stopLoop();
      setBundleVersion((v) => v + 1);
      return;
    }
    runSingleStep(false);
    timerRef.current = window.setTimeout(runTick, 16);
  }, [runSingleStep, stopLoop, trainingConfig.maxSteps]);

  const handleToggleTrain = useCallback(() => {
    if (isTrainingRef.current) {
      stopLoop();
      setBundleVersion((v) => v + 1);
      return;
    }
    if (modelRef.current.step >= trainingConfig.maxSteps) {
      rebuildModel();
    }
    isTrainingRef.current = true;
    setIsTraining(true);
    timerRef.current = window.setTimeout(runTick, 16);
  }, [rebuildModel, runTick, stopLoop, trainingConfig.maxSteps]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleRunBurst = () => {
    if (isTrainingRef.current) return;
    for (let i = 0; i < 20; i += 1) {
      runSingleStep(i === 19);
    }
    setBundleVersion((v) => v + 1);
  };

  const handleSelectPreset = (id: string) => {
    const preset = DATASET_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    stopLoop();
    setPresetId(preset.id);
    setCorpus(preset.text);
    setPrompt(preset.samplePrompt);
    const nextTok = CharTokenizer.fromCorpus(preset.text);
    const nextCfg = { ...modelConfig, vocabSize: nextTok.vocabSize };
    setModelConfig(nextCfg);
    modelRef.current = new FoldTransformer(nextCfg);
    rngRef.current = createSeededRng(nextCfg.seed);
    setStep(0);
    setTokensSeen(0);
    setLastTrainLoss(null);
    setLastValLoss(null);
    setHistory([]);
    setLiveSample('');
    setGeneration(null);
    setAttention(modelRef.current.inspectAttention(preset.samplePrompt, nextTok));
    setWeightStats(modelRef.current.exportWeightStats());
    setBundleVersion((v) => v + 1);
  };

  const handleChangeCorpus = (nextText: string) => {
    stopLoop();
    setPresetId('custom');
    setCorpus(nextText);
    const nextTok = CharTokenizer.fromCorpus(nextText);
    if (nextTok.vocabSize !== modelRef.current.config.vocabSize) {
      const nextCfg = { ...modelConfig, vocabSize: nextTok.vocabSize };
      setModelConfig(nextCfg);
      modelRef.current = new FoldTransformer(nextCfg);
      setStep(0);
      setTokensSeen(0);
      setLastTrainLoss(null);
      setLastValLoss(null);
      setHistory([]);
      setWeightStats(modelRef.current.exportWeightStats());
    }
  };

  const handleGenerate = () => {
    const res = modelRef.current.generate(prompt, tokenizer, {
      maxNewTokens,
      temperature,
      topK,
      seed: Date.now(),
    });
    setGeneration(res);
    setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
  };

  const handleRefreshAttention = (text: string) => {
    setAttention(modelRef.current.inspectAttention(text, tokenizer));
  };

  const handleChangeModelConfig = (patch: Partial<ModelConfig>) => {
    setModelConfig((prev) => {
      const merged = { ...prev, ...patch };
      if (patch.name && !patch.slug) {
        merged.slug = slugifyModelName(patch.name);
      }
      return merged;
    });
  };

  const generatedFiles = useMemo(() => {
    if (activeTab !== 'repository') return [];
    const ckpt = modelRef.current.exportCheckpoint(trainingConfig, tokenizer);
    return generateModelBundle(targetFolder, modelRef.current.config, trainingConfig, tokenizer, ckpt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, bundleVersion, targetFolder, trainingConfig, tokenizer]);

  const activePreset = DATASET_PRESETS.find((p) => p.id === presetId);
  const activeDatasetLabel = activePreset ? activePreset.name : 'Custom Corpus';
  const activeTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Training';

  const handleAuthChanged = useCallback((connected: boolean, login: string | null) => {
    setGhConnected(connected);
    setGhLogin(login);
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-slate-200 bg-slate-50/70">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Fold AI Studio
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Workspace sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-1.5 text-xs">
          <p className="font-medium text-slate-800 truncate">{modelConfig.name}</p>
          <p className="font-mono tabular-nums text-slate-500">
            {modelRef.current.parameterCount.toLocaleString()} params · step {step}
          </p>
          <p className="text-slate-500 truncate">
            {ghConnected && ghLogin ? `GitHub: ${ghLogin}` : 'GitHub not connected'}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold tracking-tight text-slate-900">Fold AI Studio</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-600 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 md:px-8 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">Fold AI Studio</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeTabLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'repository' ? 'training' : 'repository')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeTab === 'repository' ? 'Back to Training' : 'Export Model'}
          </button>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1240px] w-full mx-auto">
          {activeTab === 'training' && (
            <TrainingView
              modelConfig={modelConfig}
              trainingConfig={trainingConfig}
              parameterCount={modelRef.current.parameterCount}
              isTraining={isTraining}
              step={step}
              tokensSeen={tokensSeen}
              lastTrainLoss={lastTrainLoss}
              lastValLoss={lastValLoss}
              history={history}
              liveSample={liveSample}
              weightStats={weightStats}
              datasetName={activeDatasetLabel}
              onToggleTrain={handleToggleTrain}
              onStepOnce={() => {
                runSingleStep(true);
                setBundleVersion((v) => v + 1);
              }}
              onRunBurst={handleRunBurst}
              onResetModel={() => rebuildModel()}
              onChangeTrainingConfig={(patch) => setTrainingConfig((prev) => ({ ...prev, ...patch }))}
              onOpenPlayground={() => {
                if (!generation) handleGenerate();
                setActiveTab('playground');
              }}
              onOpenRepo={() => setActiveTab('repository')}
            />
          )}

          {activeTab === 'architecture' && (
            <ArchitectureView
              modelConfig={modelConfig}
              trainingConfig={trainingConfig}
              targetFolder={targetFolder}
              onChangeTargetFolder={setTargetFolder}
              onChangeModelConfig={handleChangeModelConfig}
              onChangeTrainingConfig={(patch) => setTrainingConfig((prev) => ({ ...prev, ...patch }))}
              onRebuildModel={() => {
                rebuildModel();
                setActiveTab('training');
              }}
            />
          )}

          {activeTab === 'dataset' && (
            <DatasetView
              activePresetId={presetId}
              corpus={corpus}
              tokenizer={tokenizer}
              trainCount={trainIds.length}
              valCount={valIds.length}
              onSelectPreset={handleSelectPreset}
              onChangeCorpus={handleChangeCorpus}
            />
          )}

          {activeTab === 'playground' && (
            <PlaygroundView
              prompt={prompt}
              onChangePrompt={setPrompt}
              temperature={temperature}
              onChangeTemperature={setTemperature}
              topK={topK}
              onChangeTopK={setTopK}
              maxNewTokens={maxNewTokens}
              onChangeMaxNewTokens={setMaxNewTokens}
              generation={generation}
              attention={attention}
              step={step}
              onGenerate={handleGenerate}
              onRefreshAttention={handleRefreshAttention}
            />
          )}

          {activeTab === 'repository' && (
            <RepositoryView
              targetFolder={targetFolder}
              onChangeTargetFolder={setTargetFolder}
              generatedFiles={generatedFiles}
              modelName={modelConfig.name}
              step={step}
              onAuthChanged={handleAuthChanged}
            />
          )}
        </main>
      </div>
    </div>
  );
}

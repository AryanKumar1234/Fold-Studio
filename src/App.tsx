import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Database,
  GitFork,
  Layers,
  Menu,
  MessageSquare,
  Terminal,
  X,
} from 'lucide-react';
import { CORE_PRESET, support } from './ml/corePreset';
import { answerLocal } from './ml/localChat';
import { DATASET_PRESETS, splitTrainVal } from './ml/datasets';
import { CharTokenizer } from './ml/tokenizer';
import { FoldTransformer, createSeededRng, slugifyModelName } from './ml/transformer';
import { generateModelBundle } from './ml/codegen';
import { PRETRAINED_META, fetchPretrainedWeights } from './ml/pretrained';
import { TrainingView } from './components/TrainingView';
import { ArchitectureView } from './components/ArchitectureView';
import { DatasetView } from './components/DatasetView';
import { PlaygroundView } from './components/PlaygroundView';
import { RepositoryView } from './components/RepositoryView';
import { FoldChat } from './components/FoldChat';
import { ChatView, type AssistantSpecialty, type ChatEngineMode } from './components/ChatView';
import { PWAInstallButton } from './components/PWAInstallButton';
import type {
  AttentionSnapshot,
  ChatMessage,
  GeneratedFile,
  GenerationResult,
  ModelConfig,
  TrainingConfig,
  TrainingStepMetric,
} from './ml/types';

type NavTab = 'training' | 'chat' | 'architecture' | 'dataset' | 'playground' | 'repository';

const DEFAULT_PRESET = CORE_PRESET;
const makeTokenizer = (text: string) => text === CORE_PRESET.text
  ? CharTokenizer.fromSerialized(PRETRAINED_META.tokenizer.chars)
  : CharTokenizer.fromCorpus(text);

const DEFAULT_TRAINING_CONFIG: TrainingConfig = {
  ...PRETRAINED_META.trainingConfig,
  batchSize: 1, // Device training is single-threaded.
};

function makeInitialModelConfig(vocabSize: number): ModelConfig {
  return {
    ...PRETRAINED_META.modelConfig,
    vocabSize,
  };
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Activity }> = [
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'dataset', label: 'Dataset', icon: Database },
  { id: 'playground', label: 'Playground', icon: Terminal },
  { id: 'repository', label: 'Repository', icon: GitFork },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [corpus, setCorpus] = useState<string>(() => {
    try {
      const stored = window.localStorage.getItem('fold_studio_corpus_v4');
      if (stored) return stored;
      const old = window.localStorage.getItem('fold_studio_corpus_v3');
      return old && old !== DATASET_PRESETS[0].text ? old : DEFAULT_PRESET.text;
    } catch {
      return DEFAULT_PRESET.text;
    }
  });

  const [presetId, setPresetId] = useState(corpus === CORE_PRESET.text ? CORE_PRESET.id : 'custom');
  const tokenizer = useMemo(() => makeTokenizer(corpus), [corpus]);
  const { trainIds, valIds } = useMemo(
    () => splitTrainVal(tokenizer.encode(corpus), 0.85),
    [tokenizer, corpus],
  );

  const [modelConfig, setModelConfig] = useState<ModelConfig>(() =>
    makeInitialModelConfig(tokenizer.vocabSize),
  );
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>(DEFAULT_TRAINING_CONFIG);
  const [targetFolder, setTargetFolder] = useState<string>('models/fold-core-1m');

  const initialUsePretrained =
    presetId === CORE_PRESET.id && corpus === DEFAULT_PRESET.text &&
    tokenizer.vocabSize === PRETRAINED_META.modelConfig.vocabSize;

  const [modelRef] = useState(() => ({ current: new FoldTransformer(modelConfig) }));
  const [loadError, setLoadError] = useState(false);
  const [loadId, setLoadId] = useState(0);
  const [checkedChat, setCheckedChat] = useState(initialUsePretrained);
  const rngRef = useRef<() => number>(createSeededRng(2026));
  const timerRef = useRef<number | null>(null);
  const isTrainingRef = useRef(false);

  const [isLoadingWeights, setIsLoadingWeights] = useState(initialUsePretrained);
  const [isTraining, setIsTraining] = useState(false);
  const [step, setStep] = useState(() => (initialUsePretrained ? PRETRAINED_META.step : 0));
  const [tokensSeen, setTokensSeen] = useState(() => (initialUsePretrained ? PRETRAINED_META.tokensSeen : 0));
  const [lastTrainLoss, setLastTrainLoss] = useState<number | null>(() =>
    initialUsePretrained ? PRETRAINED_META.lastTrainLoss : null,
  );
  const [lastValLoss, setLastValLoss] = useState<number | null>(() =>
    initialUsePretrained ? PRETRAINED_META.lastValLoss : null,
  );
  const [history, setHistory] = useState<TrainingStepMetric[]>(() =>
    initialUsePretrained ? PRETRAINED_META.history : [],
  );
  const [liveSample, setLiveSample] = useState(() => (initialUsePretrained ? PRETRAINED_META.sample : ''));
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
  const [chatMode, setChatMode] = useState<ChatEngineMode>('local');
  const localScreen = activeTab === 'chat' && chatMode === 'local';
  const [assistantSpecialty, setAssistantSpecialty] = useState<AssistantSpecialty>('android');
  const [assistantMessages, setAssistantMessages] = useState<ChatMessage[]>([]);
  const [localChatMessages, setLocalChatMessages] = useState<ChatMessage[]>([]);
  const [chatTemperature, setChatTemperature] = useState(0.25);
  const [isAssistantStreaming, setIsAssistantStreaming] = useState(false);
  const [isLocalGenerating, setIsLocalGenerating] = useState(false);
  const [savedBuildFiles, setSavedBuildFiles] = useState<GeneratedFile[]>([]);

  // Persist corpus edits locally
  useEffect(() => {
    try {
      window.localStorage.setItem('fold_studio_corpus_v4', corpus);
    } catch {
      // Ignore storage quota errors
    }
  }, [corpus]);

  // Stream-load binary pre-trained Fold Core 1M weights into memory
  useEffect(() => {
    if (!initialUsePretrained) return;
    const m = modelRef.current;
    setLoadError(false);
    let cancelled = false;
    setIsLoadingWeights(true);
    fetchPretrainedWeights(PRETRAINED_META.weightsUrl)
      .then((weights) => {
        if (cancelled || modelRef.current !== m) return;
        if (weights.length !== m.parameterCount || !weights.every(Number.isFinite)) {
          throw new Error('Invalid checkpoint');
        }
        m.loadWeightsBinary(weights);
        m.step = PRETRAINED_META.step;
        m.tokensSeen = PRETRAINED_META.tokensSeen;
        m.lastTrainLoss = PRETRAINED_META.lastTrainLoss;
        m.lastValLoss = PRETRAINED_META.lastValLoss;
        setCheckedChat(true);
        setStep(m.step);
        setTokensSeen(m.tokensSeen);
        setLastTrainLoss(m.lastTrainLoss);
        setLastValLoss(m.lastValLoss);
        setHistory(PRETRAINED_META.history);
        setLiveSample(PRETRAINED_META.sample);
        setWeightStats(m.exportWeightStats());
        setAttention(m.inspectAttention(prompt, tokenizer));
        setBundleVersion((v) => v + 1);
      })
      .catch(() => {
        if (!cancelled && m === modelRef.current) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingWeights(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadId, initialUsePretrained]);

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
      setCheckedChat(false);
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
      setCheckedChat(false);
      setLocalChatMessages([]);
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

  // Initialize initial attention view once when not waiting for pre-trained binary weights
  useEffect(() => {
    if (!initialUsePretrained) {
      setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chunked non-blocking training loop
  const runTick = useCallback((target = trainingConfig.maxSteps) => {
    if (!isTrainingRef.current) return;
    if (modelRef.current.step >= target) {
      stopLoop();
      setBundleVersion((v) => v + 1);
      return;
    }
    runSingleStep(false);
    timerRef.current = window.setTimeout(() => runTick(target), 16);
  }, [runSingleStep, stopLoop, trainingConfig.maxSteps]);

  const handleToggleTrain = useCallback(() => {
    if (isTrainingRef.current) {
      stopLoop();
      setBundleVersion((v) => v + 1);
      return;
    }
    const target = modelRef.current.step >= trainingConfig.maxSteps
      ? modelRef.current.step + 100 : trainingConfig.maxSteps;
    if (target !== trainingConfig.maxSteps) setTrainingConfig(cfg => ({ ...cfg, maxSteps: target }));
    isTrainingRef.current = true;
    setIsTraining(true);
    timerRef.current = window.setTimeout(() => runTick(target), 16);
  }, [rebuildModel, runTick, stopLoop, trainingConfig.maxSteps]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleRunBurst = () => handleQuickTrain(20);

  const handleSelectPreset = (id: string) => {
    const preset = [CORE_PRESET, ...DATASET_PRESETS].find((p) => p.id === id);
    if (!preset) return;
    stopLoop();
    setPresetId(preset.id);
    setCorpus(preset.text);
    setPrompt(preset.samplePrompt);
    setCheckedChat(false);
    setLocalChatMessages([]);
    const nextTok = makeTokenizer(preset.text);
    if (preset.id === CORE_PRESET.id) {
      const cfg = makeInitialModelConfig(nextTok.vocabSize);
      modelRef.current = new FoldTransformer(cfg);
      setModelConfig(cfg);
      setTrainingConfig(DEFAULT_TRAINING_CONFIG);
      setGeneration(null);
      setIsLoadingWeights(true);
      setLoadId(i => i + 1);
      return;
    }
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
    setCheckedChat(false);
    const nextTok = makeTokenizer(nextText);
    if (nextTok.vocabSize !== tokenizer.vocabSize || nextTok.chars.some((w,i) => w !== tokenizer.chars[i])) {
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
      stopToken: tokenizer.useWords ? "\n" : undefined,
    });
    setGeneration(res);
    setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
  };

  const handleRefreshAttention = (text: string) => {
    setAttention(modelRef.current.inspectAttention(text, tokenizer));
  };

  const handleQuickTrain = (count: number) => {
    if (isTrainingRef.current) return;
    isTrainingRef.current = true;
    setIsTraining(true);
    let remaining = count;
    const advance = () => {
      if (!isTrainingRef.current) return;
      runSingleStep(--remaining === 0);
      if (remaining > 0) timerRef.current = window.setTimeout(advance, 16);
      else {
        stopLoop();
        setBundleVersion(v => v + 1);
      }
    };
    timerRef.current = window.setTimeout(advance, 16);
  };

  const handleSendChatMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: text,
      mode: chatMode,
    };

    if (chatMode === 'local') {
      if (isLocalGenerating || isLoadingWeights || loadError) return;
      const current = modelRef.current;
      const isQaDataset = presetId === 'fold-logic' || corpus.includes('Q: ');
      const formattedPrompt = isQaDataset ? `Q: ${text}\nA: ` : text;
      const replyId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setLocalChatMessages((prev) => [
        ...prev,
        userMsg,
        { id: replyId, role: 'assistant', content: '', mode: 'local', streaming: true },
      ]);
      setIsLocalGenerating(true);

      window.setTimeout(() => {
        try {
          if (current !== modelRef.current) return;
          let source: string | undefined;
          let cleanedReply: string;
          if (checkedChat && presetId === CORE_PRESET.id) {
            const result = answerLocal(current, tokenizer, text, chatTemperature, support);
            source = result.source;
            cleanedReply = result.content;
          } else {
            const res = current.generate(formattedPrompt, tokenizer, {
              maxNewTokens: 64, temperature: chatTemperature, topK: 3, seed: 42,
              stopToken: tokenizer.useWords ? '\n' : undefined,
            });
            const reply = isQaDataset ? res.completion.split(/\n\s*\n|\nQ:/)[0] : res.completion;
            cleanedReply = reply.trim() || '(empty response — try training a few more steps)';
          }
          setLocalChatMessages((prev) =>
            prev.map((m) =>
              m.id === replyId
                ? {
                    ...m,
                    content: cleanedReply,
                    source,
                    streaming: false,
                    step: modelRef.current.step,
                    temperature: chatTemperature,
                  }
                : m,
            ),
          );
        } catch {
          setLocalChatMessages(prev => prev.map(m => m.id !== replyId ? m : {
            ...m, error: true, streaming: false, content: 'Local generation failed. Reload Fold Chat from Dataset.',
          }));
        } finally {
          setIsLocalGenerating(false);
        }
      }, 20);
      return;
    }

    // Fold Assistant (server-side SSE streaming)
    const replyId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const historyPayload = [...assistantMessages, userMsg]
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    setAssistantMessages((prev) => [
      ...prev,
      userMsg,
      { id: replyId, role: 'assistant', content: '', mode: 'assistant', streaming: true },
    ]);
    setIsAssistantStreaming(true);

    try {
      const resp = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historyPayload, specialty: assistantSpecialty }),
      });

      if (!resp.ok || !resp.body) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Request failed (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const chunk of events) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const evt = JSON.parse(jsonStr) as { type: string; text?: string; error?: string };
          if (evt.type === 'delta' && evt.text) {
            accumulated += evt.text;
            const snapshot = accumulated;
            setAssistantMessages((prev) =>
              prev.map((m) => (m.id === replyId ? { ...m, content: snapshot } : m)),
            );
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'Assistant returned an error.');
          }
        }
      }

      setAssistantMessages((prev) =>
        prev.map((m) => (m.id === replyId ? { ...m, streaming: false } : m)),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach Fold Assistant.';
      setAssistantMessages((prev) =>
        prev.map((m) =>
          m.id === replyId
            ? { ...m, content: message, streaming: false, error: true }
            : m,
        ),
      );
    } finally {
      setIsAssistantStreaming(false);
    }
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

  const handleAddBuildFile = useCallback((rawPath: string, content: string, language: string) => {
    const cleanPath = rawPath.replace(/^\/+/, '').replace(/\.\./g, '').trim() || 'builds/file.txt';
    setSavedBuildFiles((prev) => {
      const nextEntry: GeneratedFile = {
        path: cleanPath,
        language,
        description: 'Added from Fold Assistant chat build',
        content,
      };
      const existingIdx = prev.findIndex((f) => f.path === cleanPath);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = nextEntry;
        return copy;
      }
      return [...prev, nextEntry];
    });
  }, []);

  const generatedFiles = useMemo(() => {
    if (activeTab !== 'repository') return [];
    const m = modelRef.current;
    const isLarge = m.parameterCount > 200_000;
    const ckpt = isLarge
      ? {
          format: 'fold-ai-checkpoint-v1' as const,
          createdAt: new Date().toISOString(),
          modelConfig: { ...m.config },
          trainingConfig: { ...trainingConfig },
          tokenizer: tokenizer.toJSON(),
          step: m.step,
          tokensSeen: m.tokensSeen,
          lastTrainLoss: m.lastTrainLoss,
          lastValLoss: m.lastValLoss,
          weights: {},
        }
      : m.exportCheckpoint(trainingConfig, tokenizer);
    const binaryInfo = isLarge
      ? { url: PRETRAINED_META.weightsUrl, bytes: m.parameterCount * 4 }
      : undefined;
    const modelFiles = generateModelBundle(targetFolder, m.config, trainingConfig, tokenizer, ckpt, binaryInfo);
    const merged = [...modelFiles];
    for (const bf of savedBuildFiles) {
      if (!merged.some((f) => f.path === bf.path)) merged.push(bf);
    }
    return merged;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, bundleVersion, targetFolder, trainingConfig, tokenizer, savedBuildFiles]);

  const activePreset = [CORE_PRESET, ...DATASET_PRESETS].find((p) => p.id === presetId);
  const activeDatasetLabel = activePreset ? activePreset.name : 'Custom Corpus';
  const activeTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Training';

  const handleAuthChanged = useCallback((connected: boolean, login: string | null) => {
    setGhConnected(connected);
    setGhLogin(login);
  }, []);

  if (isLoadingWeights || loadError) {
    return <main className="p-8 max-w-md mx-auto" role="status">
      <h1 className="text-xl font-semibold">Fold Core 1M</h1>
      {loadError ? <>
        <p className="my-4">The offline weights could not be verified. Check your installation and try again.</p>
        <button type="button" className="rounded bg-blue-700 text-white px-4 py-2"
          onClick={() => setLoadId(i => i + 1)}>Retry</button>
      </> : <p className="my-4">Loading the offline model…</p>}
    </main>;
  }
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
        {!localScreen && <header className="h-14 px-4 md:px-8 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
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

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'repository' ? 'training' : 'repository')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeTab === 'repository' ? 'Back to Training' : 'Export Model'}
            </button>
          </div>
        </header>}

        <main className={localScreen ? 'flex-1 min-w-0 w-full' : 'flex-1 p-4 md:p-8 max-w-[1240px] w-full mx-auto'}>
          <div hidden={!localScreen}>
            <FoldChat
              menu={() => setMobileNavOpen(true)}
              assistant={() => setChatMode('assistant')}
              coreName={modelRef.current.config.name}
              checked={checkedChat}
              temperature={chatTemperature}
              setTemperature={setChatTemperature}
              coreMessages={localChatMessages}
              coreBusy={isLocalGenerating}
              coreSend={text => { void handleSendChatMessage(text); }}
              clearCore={() => setLocalChatMessages([])}
              showTraining={() => setActiveTab('training')}
            />
          </div>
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
              isLoadingWeights={isLoadingWeights}
            />
          )}

          {activeTab === 'chat' && chatMode === 'assistant' && (
            <ChatView
              checkedChat={checkedChat}
              mode={chatMode}
              onChangeMode={setChatMode}
              specialty={assistantSpecialty}
              onChangeSpecialty={setAssistantSpecialty}
              modelName={modelConfig.name}
              step={step}
              maxSteps={trainingConfig.maxSteps}
              lastTrainLoss={lastTrainLoss}
              temperature={chatTemperature}
              onChangeTemperature={setChatTemperature}
              messages={chatMode === 'assistant' ? assistantMessages : localChatMessages}
              suggestions={
                presetId === 'ts-micro'
                  ? ['export function clamp', 'export function dot', 'export function relu']
                  : presetId === 'verse'
                    ? ['Bright signals ', 'The morning matrix ', 'No borrowed engine ']
                    : presetId === 'kotlin-compose'
                      ? ['@Composable\nfun ', 'data class HomeUiState', 'class HomeViewModel']
                      : ['Who are you?', 'How do I build an Android screen?', 'Can you run offline?', 'How does attention work?']
              }
              onSendMessage={(msg) => {
                void handleSendChatMessage(msg);
              }}
              onClearChat={() => {
                if (chatMode === 'assistant') setAssistantMessages([]);
                else setLocalChatMessages([]);
              }}
              onQuickTrain={handleQuickTrain}
              onAddBuildFile={handleAddBuildFile}
              savedBuildCount={savedBuildFiles.length}
              onOpenRepo={() => setActiveTab('repository')}
              isTraining={isTraining}
              isResponding={chatMode === 'assistant' ? isAssistantStreaming : isLocalGenerating}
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
              parameterCount={modelRef.current.parameterCount}
              step={step}
              onAuthChanged={handleAuthChanged}
            />
          )}
        </main>
      </div>
    </div>
  );
}

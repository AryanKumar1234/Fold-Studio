import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowUpRight, History,
  Database,
  GitFork,
  Layers,
  Menu,
  MessageSquare,
  Terminal,
  X,
} from 'lucide-react';
import { CORE_PRESET } from './ml/corePreset';
import { StudioClient } from './ml/StudioClient';
import { DATASET_PRESETS, splitTrainVal } from './ml/datasets';
import { CharTokenizer } from './ml/tokenizer';
import { calculateParameterBreakdown, slugifyModelName } from './ml/transformer';
import { useStudioNavigation, type NavTab } from './hooks/useStudioNavigation';
import { PRETRAINED_META, fetchPretrainedWeights } from './ml/pretrained';
import { TrainingView } from './components/TrainingView';
import { ArchitectureView } from './components/ArchitectureView';
import { DatasetView } from './components/DatasetView';
import { PlaygroundView } from './components/PlaygroundView';
import { RepositoryView } from './components/RepositoryView';
import { chats, useMessages, useStorage, type Conversation, type Variant } from './chat/conversations';
import { ChatHistory } from './chat/ChatHistory';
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
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'training', label: 'Training', icon: Activity },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'dataset', label: 'Dataset', icon: Database },
  { id: 'playground', label: 'Playground', icon: Terminal },
  { id: 'repository', label: 'Repository', icon: GitFork },
];

export default function App() {
  const [chatMode, setChatMode] = useState<ChatEngineMode>('local');
  const returnToLocal = useCallback(() => setChatMode('local'), []);
  const {activeTab, navigate, back, mobileNavOpen, setMobileNavOpen} =
    useStudioNavigation(chatMode === 'assistant', returnToLocal);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (mobileNavOpen && !drawer.current?.open) drawer.current?.showModal();
    else if (!mobileNavOpen) drawer.current?.close();
  }, [mobileNavOpen]);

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
  const showDataset = activeTab === 'dataset';
  const {trainIds, valIds} = useMemo(
    () => showDataset ? splitTrainVal(tokenizer.encode(corpus)) : {trainIds:[], valIds:[]},
    [showDataset, tokenizer, corpus],
  );

  const [modelConfig, setModelConfig] = useState<ModelConfig>(() =>
    makeInitialModelConfig(tokenizer.vocabSize),
  );
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>(DEFAULT_TRAINING_CONFIG);
  const [targetFolder, setTargetFolder] = useState<string>('models/fold-core-1m');

  const initialUsePretrained =
    presetId === CORE_PRESET.id && corpus === DEFAULT_PRESET.text &&
    tokenizer.vocabSize === PRETRAINED_META.modelConfig.vocabSize;

  const client = useRef<StudioClient | null>(null);
  const [session, setSession] = useState(() => ({
    config:modelConfig, chars:tokenizer.chars, pretrained:initialUsePretrained,
  }));
  const parameterCount = useMemo(() => calculateParameterBreakdown(session.config).total, [session]);
  const [loadError, setLoadError] = useState(false);
  const [operationError, setOperationError] = useState('');
  const [checkedChat, setCheckedChat] = useState(initialUsePretrained);
  const [isLoadingWeights, setIsLoadingWeights] = useState(true);
  const [isTraining, setIsTraining] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [sampling, setSampling] = useState(false);
  const loop = useRef<{stop:boolean} | null>(null);
  const latestConfig = useRef(trainingConfig);
  latestConfig.current = trainingConfig;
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
  const [weightStats, setWeightStats] = useState({min:0,max:0,std:0,meanAbs:0,histogram:[] as number[]});

  const [prompt, setPrompt] = useState(DEFAULT_PRESET.samplePrompt);
  const [temperature, setTemperature] = useState(0.75);
  const [topK, setTopK] = useState(8);
  const [maxNewTokens, setMaxNewTokens] = useState(64);
  const [generation, setGeneration] = useState<GenerationResult | null>(null);
  const [attention, setAttention] = useState<AttentionSnapshot | null>(null);

  const [ghConnected, setGhConnected] = useState(false);
  const [ghLogin, setGhLogin] = useState<string | null>(null);
  const localScreen = activeTab === 'chat' && chatMode === 'local';
  const [assistantSpecialty, setAssistantSpecialty] = useState<AssistantSpecialty>('android');
  const storage = useStorage();
  const assistantMessages = useMessages('assistant');
  const localChatMessages = useMessages('core');
  const setAssistantMessages = (next:(prev:ChatMessage[])=>ChatMessage[]) => chats.update('assistant',next);
  const setLocalChatMessages = (next:(prev:ChatMessage[])=>ChatMessage[]) => chats.update('core',next);
  const [selected,setSelected] = useState<Variant|null>(null);
  const [showHistory,setShowHistory] = useState(false);
  const currentModel = chatMode==='assistant'?'assistant':selected??'core';
  const viewHistory = () => { setMobileNavOpen(false); setShowHistory(true); };
  const openChat = (chat?:Conversation) => {
    if (chat) {
      if (!chats.select(chat)) return;
    } else chats.fresh(currentModel);
    const model = chat?.model ?? currentModel;
    if (model!=='assistant') {
      setSelected(model==='core'?null:model);
      try { localStorage.setItem('fold.chat.selected',model); } catch { /* session only */ }
    }
    setChatMode(model==='assistant'?'assistant':'local');
    navigate('chat');
    setShowHistory(false);
  };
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

  useEffect(() => {
    const engine = new StudioClient();
    client.current = engine;
    setLoadError(false);
    setOperationError('');
    setIsLoadingWeights(true);
    setIsTraining(false);
    setPausing(false);
    setIsLocalGenerating(false);
    setSampling(false);
    setAttention(null);
    setGeneration(null);
    const base = session.pretrained ? PRETRAINED_META : null;
    setStep(base?.step ?? 0);
    setTokensSeen(base?.tokensSeen ?? 0);
    setLastTrainLoss(base?.lastTrainLoss ?? null);
    setLastValLoss(base?.lastValLoss ?? null);
    setHistory(base?.history ?? []);
    setLiveSample(base?.sample ?? '');
    setCheckedChat(!!base);
    async function start() {
      try {
        const weights = base ? await fetchPretrainedWeights(base.weightsUrl) : undefined;
        if (client.current !== engine) return;
        const stats = await engine.run('init', {config:session.config, chars:session.chars, weights},
          weights ? [weights.buffer as ArrayBuffer] : []);
        if (client.current !== engine) return;
        setWeightStats(stats);
        setIsLoadingWeights(false);
      } catch {
        if (client.current === engine) setLoadError(true);
      }
    }
    void start();
    return () => {
      client.current = null;
      loop.current = null;
      engine.close();
    };
  }, [session]);

  function pause() {
    if (loop.current) {
      loop.current.stop = true;
      setPausing(true);
    }
  }

  async function handleQuickTrain(count:number) {
    const engine = client.current;
    if (!engine || loop.current || isLoadingWeights || count < 1) return;
    const run = {stop:false};
    loop.current = run;
    const target = Math.max(step + count, trainingConfig.maxSteps);
    if (target !== trainingConfig.maxSteps) setTrainingConfig(cfg => ({...cfg, maxSteps:target}));
    setIsTraining(true);
    setOperationError('');
    try {
      // Submit one step at a time. Pause commits the current step and leaves
      // the worker alive, so resuming keeps optimizer state and the RNG.
      for (let i = 0; i < count && !run.stop; i++) {
        const {metric, stats, sample} = await engine.run('train', {
          corpus:i === 0 ? corpus : undefined, prompt, final:i === count-1,
          cfg:{...latestConfig.current, maxSteps:target},
        });
        if (loop.current !== run) return;
        setCheckedChat(false);
        setStep(metric.step);
        setTokensSeen(metric.tokensSeen);
        setLastTrainLoss(metric.trainLoss);
        if (metric.valLoss !== null) setLastValLoss(metric.valLoss);
        setHistory(prev => [...prev, metric]);
        if (sample !== null) setLiveSample(sample);
        if (stats) setWeightStats(stats);
      }
      if (run.stop) {
        const stats = await engine.run('stats', null);
        if (loop.current === run) setWeightStats(stats);
      }
    } catch (error) {
      if (loop.current === run) setOperationError((error as Error).message);
    } finally {
      if (loop.current === run) {
        loop.current = null;
        setIsTraining(false);
        setPausing(false);
      }
    }
  }

  function handleToggleTrain() {
    if (loop.current) pause();
    else void handleQuickTrain(step >= trainingConfig.maxSteps ? 100 : trainingConfig.maxSteps - step);
  }

  function rebuildModel(nextTok = tokenizer, pretrained = false) {
    const config = pretrained ? makeInitialModelConfig(nextTok.vocabSize)
      : {...modelConfig, vocabSize:nextTok.vocabSize};
    if (pretrained) setTrainingConfig(DEFAULT_TRAINING_CONFIG);
    setModelConfig(config);
    setIsLoadingWeights(true);
    chats.fresh('core');
    setSession({config, chars:nextTok.chars, pretrained});
  }

  function handleSelectPreset(id:string) {
    const preset = [CORE_PRESET, ...DATASET_PRESETS].find(p => p.id === id);
    if (!preset) return;
    setPresetId(id);
    setCorpus(preset.text);
    setPrompt(preset.samplePrompt);
    rebuildModel(makeTokenizer(preset.text), id === CORE_PRESET.id);
  }

  function handleChangeCorpus(text:string) {
    pause();
    setPresetId('custom');
    setCorpus(text);
    setCheckedChat(false);
    const next = makeTokenizer(text);
    if (next.vocabSize !== tokenizer.vocabSize || next.chars.some((c,i) => c !== tokenizer.chars[i])) {
      rebuildModel(next);
    }
  }

  async function handleGenerate() {
    const engine = client.current;
    if (!engine || sampling || isLoadingWeights) return;
    setSampling(true);
    setOperationError('');
    try {
      const result = await engine.run('generate',{prompt,maxNewTokens,temperature,topK});
      if (client.current !== engine) return;
      setGeneration(result.generation);
      setAttention(result.attention);
    } catch (error) {
      if (client.current === engine) setOperationError((error as Error).message);
    } finally {
      if (client.current === engine) setSampling(false);
    }
  }

  const handleRefreshAttention = useCallback(async (text:string) => {
    const engine = client.current;
    if (!engine) return;
    try {
      const snapshot = await engine.run('inspect', text);
      if (client.current === engine) setAttention(snapshot);
    } catch (error) {
      if (client.current === engine) setOperationError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'playground' && !attention && !sampling && !isLoadingWeights) {
      void handleRefreshAttention(prompt);
    }
  }, [activeTab, attention, sampling, isLoadingWeights, handleRefreshAttention, prompt]);

  const handleSendChatMessage = async (text: string) => {
    if (!chats.ready) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: text,
      mode: chatMode,
    };

    if (chatMode === 'local') {
      if (isLocalGenerating || isLoadingWeights || loadError) return;
      const engine = client.current;
      if (!engine) return;
      const replyId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setLocalChatMessages((prev) => [
        ...prev,
        userMsg,
        { id: replyId, role: 'assistant', content: '', mode: 'local', streaming: true },
      ]);
      setIsLocalGenerating(true);

      try {
        const result = await engine.run('chat', { text, temperature:chatTemperature,
          qa:presetId === 'fold-logic' || corpus.includes('Q: '),
          useLessons:checkedChat && presetId === CORE_PRESET.id });
        if (engine !== client.current) return;
        setLocalChatMessages(prev => prev.map(m => m.id === replyId
          ? {...m, ...result, ...('source' in result && result.source==='Topic check' && text.length>=3 && text.length<=240 ?
              {lookup:'manual' as const,source:'Fold Core',content:'I don’t know this one offline. You can rephrase it or tap Search online to check this question.'}:{}),
             streaming:false, temperature:chatTemperature} : m));
      } catch {
        if (engine === client.current) setLocalChatMessages(prev => prev.map(m => m.id !== replyId ? m : {
          ...m, error:true, streaming:false, content:'Local generation failed. Reload Fold Chat from Dataset.',
        }));
      } finally {
        if (engine === client.current) setIsLocalGenerating(false);
      }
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

  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  useEffect(() => {
    const engine = client.current;
    setGeneratedFiles(prev => prev.length ? [] : prev);
    if (!engine || activeTab !== 'repository' || isLoadingWeights || isTraining) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const files = await engine.run('bundle', {folder:targetFolder, cfg:trainingConfig});
        if (cancelled) return;
        setGeneratedFiles([...files, ...savedBuildFiles.filter(f => !files.some(file => file.path === f.path))]);
      } catch (error) {
        if (!cancelled) setOperationError((error as Error).message);
      }
    }, 120);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [activeTab, isLoadingWeights, isTraining, session, targetFolder, trainingConfig, savedBuildFiles]);

  const activePreset = [CORE_PRESET, ...DATASET_PRESETS].find((p) => p.id === presetId);
  const activeDatasetLabel = activePreset ? activePreset.name : 'Custom Corpus';
  const activeTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Training';

  const handleAuthChanged = useCallback((connected: boolean, login: string | null) => {
    setGhConnected(connected);
    setGhLogin(login);
  }, []);

  const navigation = <>
    <div className="studio-brand"><img src="/icon.svg" width="34" height="34" alt=""/> Fold Studio
      <button aria-label="Close navigation" className="md:hidden" onClick={() => setMobileNavOpen(false)}><X size={20}/></button>
    </div>
    <nav aria-label="Workspace sections">
      <button onClick={viewHistory} disabled={!chats.ready}><History size={19}/>Chat history</button>
      {NAV_ITEMS.map(({id,label,icon:Icon}) => <button key={id}
          aria-current={activeTab === id ? 'page' : undefined} onClick={() => navigate(id)}>
        <Icon size={19}/>{label}
        {id === 'training' && isTraining && <span className="running" />}
      </button>)}
    </nav>
    <footer>
      <strong>{session.config.name}</strong>
      <span>{parameterCount.toLocaleString()} parameters · Step {step}</span>
      <span>{ghConnected && ghLogin ? 'GitHub · '+ghLogin : 'Fold AI Studio · 1.7.0'}</span>
    </footer>
  </>;

  return (
    <div className="studio">
      {showHistory && <ChatHistory close={()=>setShowHistory(false)} open={openChat} start={()=>openChat()} current={chats.active(currentModel)?.id}/>}
      <aside className="studio-nav studio-side">{navigation}</aside>
      <dialog className="studio-nav studio-drawer" ref={drawer} aria-label="Navigation"
        onClose={() => setMobileNavOpen(false)}
        onClick={e => { if (e.clientX > e.currentTarget.getBoundingClientRect().right) setMobileNavOpen(false); }}>
        {navigation}
      </dialog>
      <div className="studio-column">
        {!localScreen && <header className="studio-bar">
          <button aria-label="Back" onClick={back}><ArrowLeft size={22}/></button>
          <strong>{activeTabLabel}</strong>
          <PWAInstallButton />
          {activeTab !== 'repository' && <button aria-label="Export Model" className="studio-export"
            onClick={() => { pause(); navigate('repository'); }}>Export <ArrowUpRight size={16}/></button>}
          <button aria-label="Open navigation" className="md:hidden" onClick={() => setMobileNavOpen(true)}><Menu size={21}/></button>
        </header>}
        {storage && <div role="alert" className="studio-notice">{storage}</div>}
        {operationError && <div role="alert" className="studio-notice">{operationError}
          <button onClick={()=>setOperationError('')} aria-label="Dismiss"><X size={16}/></button></div>}
        {loadError && <div role="alert" className="studio-notice">Couldn’t load the offline model.
          <button onClick={() => setSession({...session})}>Retry</button></div>}
        <main className="studio-content">
          <div hidden={!localScreen} className="chat-page">
            {chats.ready && <FoldChat
              selected={selected}
              setSelected={setSelected}
              historyPanel={viewHistory}
              menu={() => setMobileNavOpen(true)}
              assistant={() => setChatMode('assistant')}
              coreName={session.config.name}
              checked={checkedChat}
              temperature={chatTemperature}
              setTemperature={setChatTemperature}
              coreMessages={localChatMessages}
              active={localScreen}
              training={isTraining}
              coreBusy={isLocalGenerating || isLoadingWeights}
              coreSend={text => { void handleSendChatMessage(text); }}
              clearCore={() => chats.fresh('core')}
              showTraining={() => navigate('training')}
            />}
          </div>
          {!localScreen && <div key={activeTab} className="studio-page">
          {activeTab === 'training' && (
            <TrainingView
              modelConfig={session.config}
              trainingConfig={trainingConfig}
              parameterCount={parameterCount}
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
              pausing={pausing}
              onStepOnce={() => void handleQuickTrain(1)}
              onRunBurst={() => void handleQuickTrain(20)}
              onResetModel={() => rebuildModel()}
              onChangeTrainingConfig={(patch) => setTrainingConfig((prev) => ({ ...prev, ...patch }))}
              onOpenPlayground={() => {
                if (!generation) handleGenerate();
                navigate('playground');
              }}
              onOpenRepo={() => { pause(); navigate('repository'); }}
              isLoadingWeights={isLoadingWeights}
            />
          )}

          {activeTab === 'chat' && chatMode === 'assistant' && (
            <ChatView
              key={chats.active('assistant')?.id ?? 'new'}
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
                if (chatMode === 'assistant') chats.fresh('assistant');
                else chats.fresh('core');
              }}
              onQuickTrain={handleQuickTrain}
              onAddBuildFile={handleAddBuildFile}
              savedBuildCount={savedBuildFiles.length}
              onOpenRepo={() => { pause(); navigate('repository'); }}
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
                navigate('training');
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
              sampling={sampling || isLoadingWeights}
              onGenerate={handleGenerate}
              onRefreshAttention={handleRefreshAttention}
            />
          )}

          {activeTab === 'repository' && (isTraining ? <button className="studio-action" onClick={pause}>
            {pausing ? 'Finishing step…' : 'Pause training to prepare export'}</button> :
            <RepositoryView
              targetFolder={targetFolder}
              onChangeTargetFolder={setTargetFolder}
              generatedFiles={generatedFiles}
              modelName={modelConfig.name}
              parameterCount={parameterCount}
              step={step}
              onAuthChanged={handleAuthChanged}
            />
          )}
          </div>}
        </main>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Code2,
  Download,
  Monitor,
  RotateCcw,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import { RichMessage } from './RichMessage';
import type { ChatMessage } from '../ml/types';

export type ChatEngineMode = 'assistant' | 'local';
export type AssistantSpecialty = 'general' | 'android' | 'web';

interface ChatViewProps {
  checkedChat: boolean;
  mode: ChatEngineMode;
  onChangeMode: (mode: ChatEngineMode) => void;
  specialty: AssistantSpecialty;
  onChangeSpecialty: (specialty: AssistantSpecialty) => void;
  modelName: string;
  step: number;
  maxSteps: number;
  lastTrainLoss: number | null;
  temperature: number;
  onChangeTemperature: (val: number) => void;
  messages: ChatMessage[];
  suggestions: string[];
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  onQuickTrain: (steps: number) => void;
  onAddBuildFile: (filePath: string, content: string, language: string) => void;
  savedBuildCount: number;
  onOpenRepo: () => void;
  isTraining: boolean;
  isResponding: boolean;
}

const SPECIALTY_META: Record<
  AssistantSpecialty,
  { label: string; subtitle: string; suggestions: string[] }
> = {
  general: {
    label: 'General',
    subtitle: 'Full reasoning, everyday tasks, coding, and live HTML builds · runs server-side',
    suggestions: [
      'Explain how transformers learn in simple terms',
      'Write a TypeScript function to debounce API calls',
      'Build a working Pomodoro timer web app',
      'Plan a clean MVP roadmap for an Android habit tracker',
    ],
  },
  android: {
    label: 'Android',
    subtitle: 'Kotlin, Jetpack Compose, Material 3, ViewModel & StateFlow + interactive phone mockup',
    suggestions: [
      'Build an Android habit tracker app in Kotlin and Jetpack Compose with Material 3',
      'Build an Android expense splitter screen with ViewModel and StateFlow',
      'Build a Jetpack Compose Pomodoro focus timer app with interactive phone preview',
      'Create a Room database + Repository layer for offline Android notes',
    ],
  },
  web: {
    label: 'Web Apps',
    subtitle: 'Complete responsive single-file HTML/CSS/JS apps with instant live preview',
    suggestions: [
      'Build a clean kanban task board web app with drag-and-drop',
      'Build a markdown notes app with live preview and local storage',
      'Build a crisp unit and currency converter widget',
      'Build a playable retro snake game with high score tracking',
    ],
  },
};

export function ChatView({
  checkedChat,
  mode,
  onChangeMode,
  specialty,
  onChangeSpecialty,
  modelName,
  step,
  maxSteps,
  lastTrainLoss,
  temperature,
  onChangeTemperature,
  messages,
  suggestions,
  onSendMessage,
  onClearChat,
  onQuickTrain,
  onAddBuildFile,
  savedBuildCount,
  onOpenRepo,
  isTraining,
  isResponding,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState<{ code: string; lang: string } | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'phone'>(
    specialty === 'android' ? 'phone' : 'desktop',
  );
  const [showPreviewSource, setShowPreviewSource] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, messages[messages.length - 1]?.content]);

  useEffect(() => {
    if (specialty === 'android') setPreviewDevice('phone');
    else if (specialty === 'web') setPreviewDevice('desktop');
  }, [specialty]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isResponding) return;
    setDraft('');
    onSendMessage(trimmed);
  };

  const activeMeta = SPECIALTY_META[specialty];
  const activeSuggestions = mode === 'assistant' ? activeMeta.suggestions : suggestions;
  const isLowTrained = mode === 'local' && step < 30;
  const previewSrcDoc =
    preview?.lang === 'svg'
      ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">${preview.code}</body></html>`
      : preview?.code || '';

  const handleDownloadPreview = () => {
    if (!preview) return;
    const ext = preview.lang === 'svg' ? 'svg' : 'html';
    const blob = new Blob([preview.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fold-build.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7.5rem)] max-h-[860px] min-h-[540px]">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {mode === 'assistant'
              ? specialty === 'android'
                ? 'Fold Assistant · Android'
                : specialty === 'web'
                  ? 'Fold Assistant · Web Apps'
                  : 'Fold Assistant'
              : modelName}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {mode === 'assistant'
              ? activeMeta.subtitle
              : `Custom from-scratch transformer · step ${step} / ${maxSteps} · loss ${lastTrainLoss !== null ? lastTrainLoss.toFixed(3) : '—'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="tablist" aria-label="Chat model mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'assistant'}
              onClick={() => onChangeMode('assistant')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'assistant'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fold Assistant
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'local'}
              onClick={() => onChangeMode('local')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Local Model
            </button>
          </div>

          {savedBuildCount > 0 && (
            <button
              type="button"
              onClick={onOpenRepo}
              className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              Repo Queue ({savedBuildCount})
            </button>
          )}

          {mode === 'local' && (
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="chat-temp" className="text-slate-500 whitespace-nowrap">Temp</label>
              <input
                id="chat-temp"
                type="range"
                min={0.1}
                max={1.5}
                step={0.05}
                value={temperature}
                onChange={(e) => onChangeTemperature(Number(e.target.value))}
                className="w-16 accent-blue-700"
              />
              <span className="font-mono tabular-nums text-slate-700 w-7">{temperature.toFixed(2)}</span>
            </div>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              disabled={isResponding}
              onClick={() => {
                setPreview(null);
                onClearChat();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Specialty bar when in Fold Assistant mode */}
      {mode === 'assistant' && (
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-1" role="tablist" aria-label="Assistant specialty">
            {(['general', 'android', 'web'] as AssistantSpecialty[]).map((key) => {
              const active = specialty === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeSpecialty(key)}
                  className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {SPECIALTY_META[key].label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500">
            Click <span className="font-medium text-slate-700">Add to Repo</span> on any code block to commit it straight to Fold AI
          </span>
        </div>
      )}

      {/* Main split: chat thread + optional live preview pane */}
      <div className={`flex-1 min-h-0 flex gap-5 ${preview ? 'flex-col lg:flex-row' : ''}`}>
        <div className={`flex flex-col min-h-0 min-w-0 ${preview ? 'flex-1 lg:w-1/2' : 'flex-1'}`}>
          {isLowTrained && (
            <div className="mt-4 p-3.5 border border-slate-200 rounded-lg bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <p className="text-xs text-slate-700">
                Your local from-scratch model starts with random weights. Train it briefly to see it learn from your dataset.
              </p>
              <button
                type="button"
                disabled={isTraining}
                onClick={() => onQuickTrain(60)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                Train 60 Steps
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <h2 className="text-base font-semibold text-slate-900">
                  {mode === 'assistant'
                    ? specialty === 'android'
                      ? 'Build Android apps in Kotlin & Jetpack Compose'
                      : specialty === 'web'
                        ? 'Build runnable web apps with live preview'
                        : 'Ask anything or build an app'
                    : `Chat with ${modelName}`}
                </h2>
                <p className="text-sm text-slate-500 mt-1 max-w-md">
                  {mode === 'assistant'
                    ? specialty === 'android'
                      ? 'Get complete Compose UI screens, ViewModels, Gradle config, and an interactive phone mockup you can click through live.'
                      : 'Write, reason, debug, plan, or build runnable apps and save the files straight to your GitHub repository.'
                    : checkedChat
                      ? 'Ask one short question in English. Chat checks replies against 105 lessons and may retry a similar prompt. Use Playground for raw predictions.'
                      : 'Replies come directly from the custom transformer weights you train in the Training tab.'}
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl w-full">
                  {activeSuggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendMessage(q)}
                      className="text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`rounded-lg px-4 py-2.5 text-sm leading-relaxed break-words ${
                        msg.role === 'user'
                          ? 'max-w-[82%] bg-slate-900 text-white whitespace-pre-wrap'
                          : msg.error
                            ? 'max-w-[92%] bg-red-50 border border-red-200 text-red-800 text-xs'
                            : msg.mode === 'local'
                              ? 'max-w-[88%] bg-slate-50 border border-slate-200 text-slate-900 text-sm whitespace-pre-wrap'
                              : 'max-w-[96%] bg-white border border-slate-200 text-slate-900 w-full'
                      }`}
                    >
                      {msg.role === 'assistant' && msg.mode !== 'local' && !msg.error ? (
                        msg.content ? (
                          <RichMessage
                            content={msg.content}
                            isStreaming={Boolean(msg.streaming)}
                            onOpenPreview={(code, lang) => {
                              setPreview({ code, lang });
                              setShowPreviewSource(false);
                              if (specialty === 'android') setPreviewDevice('phone');
                            }}
                            onAddToRepo={onAddBuildFile}
                          />
                        ) : (
                          <span className="text-xs text-slate-400">Thinking…</span>
                        )
                      ) : msg.role === 'assistant' && msg.mode === 'local' && msg.streaming && !msg.content ? (
                        <span className="text-xs text-slate-500">Generating locally on-device…</span>
                      ) : (
                        msg.content
                      )}
                    </div>
                    <span className="mt-1 px-1 text-[11px] font-mono tabular-nums text-slate-400">
                      {msg.role === 'user'
                        ? 'You'
                        : msg.mode === 'local'
                          ? msg.streaming
                            ? `${modelName} · generating locally…`
                            : msg.source
                              ? `${msg.source} · temp ${(msg.temperature ?? temperature).toFixed(2)}`
                              : `${modelName} · step ${msg.step ?? step} · temp ${(msg.temperature ?? temperature).toFixed(2)}`
                          : msg.streaming
                            ? 'Fold Assistant · streaming…'
                            : 'Fold Assistant'}
                    </span>
                  </div>
                ))}
                <div ref={endRef} />
              </>
            )}
          </div>

          <form onSubmit={handleSubmit} className="pt-3 border-t border-slate-200 shrink-0">
            <div className="flex items-center gap-2 p-2 border border-slate-200 rounded-lg bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-all">
              <input
                type="text"
                aria-label="Message input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  mode === 'assistant'
                    ? specialty === 'android'
                      ? 'Describe the Android app or screen to build…'
                      : 'Ask a question or describe something to build…'
                    : 'Ask your local trained model…'
                }
                className="flex-1 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isResponding}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                {isResponding ? 'Sending…' : 'Send'}
              </button>
            </div>
          </form>
        </div>

        {/* Sandboxed Live Build Preview Drawer with Phone / Desktop toggle */}
        {preview && (
          <div className="lg:w-1/2 mt-4 border border-slate-200 rounded-lg bg-white flex flex-col min-h-[380px] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-900">
                {previewDevice === 'phone' ? 'Phone Preview' : 'Live Build Preview'}
              </span>
              <div className="flex items-center gap-1.5">
                {!showPreviewSource && (
                  <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded">
                    <button
                      type="button"
                      aria-label="Desktop preview frame"
                      onClick={() => setPreviewDevice('desktop')}
                      className={`p-1 rounded cursor-pointer ${
                        previewDevice === 'desktop' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Phone preview frame"
                      onClick={() => setPreviewDevice('phone')}
                      className={`p-1 rounded cursor-pointer ${
                        previewDevice === 'phone' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowPreviewSource((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Code2 className="w-3 h-3" />
                  {showPreviewSource ? 'Preview' : 'Source'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPreview}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Save
                </button>
                <button
                  type="button"
                  aria-label="Close live preview"
                  onClick={() => setPreview(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showPreviewSource ? (
              <pre className="flex-1 p-4 text-[11px] font-mono text-slate-800 overflow-auto leading-relaxed">
                <code>{preview.code}</code>
              </pre>
            ) : previewDevice === 'phone' ? (
              <div className="flex-1 bg-slate-100/80 flex items-center justify-center p-4 overflow-auto">
                <div className="w-[340px] h-[640px] max-h-full bg-white rounded-[28px] border-[6px] border-slate-900 shadow-lg overflow-hidden flex flex-col">
                  <div className="h-5 bg-slate-900 flex items-center justify-center shrink-0">
                    <div className="w-16 h-1.5 rounded-full bg-slate-700" />
                  </div>
                  <iframe
                    title="Fold Assistant mobile preview"
                    srcDoc={previewSrcDoc}
                    sandbox="allow-scripts"
                    className="flex-1 w-full bg-white border-0"
                  />
                </div>
              </div>
            ) : (
              <iframe
                title="Fold Assistant live app preview"
                srcDoc={previewSrcDoc}
                sandbox="allow-scripts"
                className="flex-1 w-full bg-white border-0"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

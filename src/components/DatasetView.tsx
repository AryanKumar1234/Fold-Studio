import { useMemo, useState, useEffect } from 'react';
import { CORE_PRESET } from '../ml/corePreset';
import { DATASET_PRESETS } from '../ml/datasets';
import { formatTokenDisplay, type CharTokenizer } from '../ml/tokenizer';

interface DatasetViewProps {
  activePresetId: string;
  corpus: string;
  tokenizer: CharTokenizer;
  trainCount: number;
  valCount: number;
  onSelectPreset: (presetId: string) => void;
  onChangeCorpus: (text: string) => void;
}

export function DatasetView({
  activePresetId,
  corpus,
  tokenizer,
  trainCount,
  valCount,
  onSelectPreset,
  onChangeCorpus,
}: DatasetViewProps) {
  const snapshot = useMemo(() => tokenizer.snapshot(corpus), [tokenizer,corpus]);
  const [limit, setLimit] = useState(64);
  useEffect(() => setLimit(64), [tokenizer]);
  const previewText = corpus.slice(0, 72);
  const previewIds = tokenizer.encode(previewText);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dataset & Tokenizer</h1>
        <p className="text-sm text-slate-500 mt-1">
          Edit the training text or switch presets. The vocabulary and train/validation split rebuild deterministically.
        </p>
      </div>

      {/* Preset selector cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[CORE_PRESET, ...DATASET_PRESETS].map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'border-blue-700 bg-blue-50/40'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{preset.name}</p>
                <span className="text-xs text-slate-500">{preset.domain}</span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{preset.description}</p>
              <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-2">
                {preset.text.length.toLocaleString()} characters
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Corpus Editor */}
        <div className="lg:col-span-7 space-y-4">
          <div className="border border-slate-200 rounded-lg bg-white p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <label htmlFor="corpus-editor" className="text-sm font-semibold text-slate-900">
                Training Corpus
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {snapshot.totalChars.toLocaleString()} chars · {trainCount} train / {valCount} val
              </span>
            </div>
            <textarea
              id="corpus-editor"
              value={corpus}
              onChange={(e) => onChangeCorpus(e.target.value)}
              rows={13}
              spellCheck={false}
              className="w-full p-3 text-xs font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
            />
          </div>

          {/* Token ID sequence preview */}
          <div className="border border-slate-200 rounded-lg bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-1">Tokenized Sequence Preview</h2>
            <p className="text-xs text-slate-500 mb-3">First {previewIds.length} tokens mapped to vocabulary indices</p>
            <div className="flex flex-wrap gap-1.5 font-mono text-xs">
              {previewIds.map((id, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded bg-slate-50 px-1.5 py-1 text-center min-w-[28px]"
                >
                  <div className="text-slate-900 font-medium leading-none">{formatTokenDisplay(tokenizer.chars[id])}</div>
                  <div className="text-[10px] text-slate-400 tabular-nums mt-1 leading-none">{id}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Vocabulary Frequency Table */}
        <div className="lg:col-span-5 border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Vocabulary Table</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {tokenizer.vocabSize} tokens
            </span>
          </div>
          <div className="max-h-[470px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-100 text-xs text-slate-500">
                <tr>
                  <th className="py-2 px-4 font-medium">ID</th>
                  <th className="py-2 px-4 font-medium">Token</th>
                  <th className="py-2 px-4 font-medium text-right">Count</th>
                  <th className="py-2 px-4 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums text-slate-700">
                {snapshot.frequencies.slice(0, limit).map((item) => (
                  <tr key={item.id}>
                    <td className="py-1.5 px-4 text-slate-400">{item.id}</td>
                    <td className="py-1.5 px-4 font-semibold text-slate-900">{formatTokenDisplay(item.char)}</td>
                    <td className="py-1.5 px-4 text-right">{item.count}</td>
                    <td className="py-1.5 px-4 text-right text-slate-500">{(item.share * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {limit < snapshot.frequencies.length && <button className="studio-action" onClick={() => setLimit(n=>n+128)}>Show more tokens</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { formatTokenDisplay } from '../ml/tokenizer';
import type { AttentionSnapshot, GenerationResult } from '../ml/types';

interface PlaygroundViewProps {
  prompt: string;
  onChangePrompt: (prompt: string) => void;
  temperature: number;
  onChangeTemperature: (val: number) => void;
  topK: number;
  onChangeTopK: (val: number) => void;
  maxNewTokens: number;
  onChangeMaxNewTokens: (val: number) => void;
  generation: GenerationResult | null;
  attention: AttentionSnapshot | null;
  step: number;
  sampling: boolean;
  onGenerate: () => void;
  onRefreshAttention: (text: string) => void;
}

export function PlaygroundView({
  prompt,
  onChangePrompt,
  temperature,
  onChangeTemperature,
  topK,
  onChangeTopK,
  maxNewTokens,
  onChangeMaxNewTokens,
  generation,
  attention,
  step,
  sampling, onGenerate,
  onRefreshAttention,
}: PlaygroundViewProps) {
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [selectedLayer, setSelectedLayer] = useState<number>(0);
  const [selectedHead, setSelectedHead] = useState<number>(0);
  const [attentionInput, setAttentionInput] = useState<string>(prompt);

  const safeStepIdx =
    generation && generation.steps.length > 0
      ? Math.min(selectedStepIdx, generation.steps.length - 1)
      : 0;
  const activeStep = generation?.steps[safeStepIdx] ?? null;

  const layerCount = attention?.layers.length ?? 0;
  const safeLayer = Math.min(selectedLayer, Math.max(0, layerCount - 1));
  const headCount = attention?.layers[safeLayer]?.length ?? 0;
  const safeHead = Math.min(selectedHead, Math.max(0, headCount - 1));
  const matrix = attention?.layers[safeLayer]?.[safeHead] ?? [];
  const attnTokens = attention?.tokens ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Playground & Attention</h1>
          <p className="text-sm text-slate-500 mt-1">
            Sample completions from the current weights (step {step}) and inspect per-head causal attention matrices.
          </p>
        </div>
        <button
          type="button"
          disabled={sampling}
          onClick={() => {
            setSelectedStepIdx(0);
            onGenerate();
          }}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {sampling ? "Generating…" : "Generate Completion"}
        </button>
      </div>

      {/* Generation Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 border border-slate-200 rounded-lg bg-white p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pg-temp" className="text-slate-600">Temperature</label>
                <span className="font-mono tabular-nums text-slate-900">{temperature.toFixed(2)}</span>
              </div>
              <input
                id="pg-temp"
                type="range"
                min={0.1}
                max={1.8}
                step={0.05}
                value={temperature}
                onChange={(e) => onChangeTemperature(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pg-topk" className="text-slate-600">Top-K</label>
                <span className="font-mono tabular-nums text-slate-900">{topK}</span>
              </div>
              <input
                id="pg-topk"
                type="range"
                min={1}
                max={20}
                step={1}
                value={topK}
                onChange={(e) => onChangeTopK(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pg-tokens" className="text-slate-600">Max New Tokens</label>
                <span className="font-mono tabular-nums text-slate-900">{maxNewTokens}</span>
              </div>
              <input
                id="pg-tokens"
                type="range"
                min={16}
                max={128}
                step={8}
                value={maxNewTokens}
                onChange={(e) => onChangeMaxNewTokens(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pg-prompt" className="block text-xs font-medium text-slate-700 mb-1.5">
              Prompt
            </label>
            <textarea
              id="pg-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => onChangePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onGenerate(); }
              }}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 mb-1.5">Output (click a generated token to inspect its probabilities)</p>
            {!generation ? (
              <div className="p-4 border border-dashed border-slate-200 rounded-md bg-slate-50 text-xs text-slate-500">
                Run Generate Completion to sample tokens from the trained model.
              </div>
            ) : (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md font-mono text-sm leading-relaxed">
                <span className="text-slate-500">{generation.prompt}</span>
                {generation.steps.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedStepIdx(idx)}
                    className={`rounded-[2px] transition-colors cursor-pointer ${
                      idx === safeStepIdx
                        ? 'bg-blue-700 text-white px-0.5'
                        : 'text-slate-900 hover:bg-blue-100'
                    }`}
                    title={`Step ${idx + 1}: "${formatTokenDisplay(s.token)}" (${(s.probability * 100).toFixed(1)}%)`}
                  >
                    {s.token === '\n' ? '↵\n' : s.token}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Softmax Probability Distribution */}
        <div className="lg:col-span-5 border border-slate-200 rounded-lg bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Next-Token Probabilities</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            {activeStep
              ? `Position +${safeStepIdx + 1} · sampled "${formatTokenDisplay(activeStep.token)}" (${(activeStep.probability * 100).toFixed(1)}%)`
              : 'Top-K softmax candidates will appear here after generation.'}
          </p>

          {!activeStep ? (
            <div className="py-10 text-center text-xs text-slate-400">No generation step selected</div>
          ) : (
            <div className="space-y-3">
              {activeStep.candidates.map((cand) => {
                const isChosen = cand.tokenId === activeStep.tokenId;
                return (
                  <div key={cand.tokenId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className={isChosen ? 'font-semibold text-blue-700' : 'text-slate-700'}>
                        {formatTokenDisplay(cand.token)}{' '}
                        <span className="text-slate-400 font-normal">id:{cand.tokenId}</span>
                      </span>
                      <span className="text-slate-700">
                        {(cand.probability * 100).toFixed(1)}% · logit {cand.logit.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-150 ${isChosen ? 'bg-blue-700' : 'bg-slate-400'}`}
                        style={{ width: `${Math.max(1, cand.probability * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Head Attention Heatmap */}
      <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Causal Self-Attention Heatmap</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rows are query positions, columns are attended keys (upper triangle is causally masked to 0).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Attention inspection text"
              value={attentionInput}
              onChange={(e) => setAttentionInput(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md w-56"
            />
            <button
              type="button"
              onClick={() => onRefreshAttention(attentionInput)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect Text
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600">Layer</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {Array.from({ length: layerCount }, (_, l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setSelectedLayer(l)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                    safeLayer === l ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  L{l + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600">Head</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {Array.from({ length: headCount }, (_, h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setSelectedHead(h)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                    safeHead === h ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  H{h + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        {matrix.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Click Inspect Text to compute live attention weights.
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="inline-block min-w-max">
              <div className="flex items-end mb-1 pl-8">
                {attnTokens.map((tok, j) => (
                  <div
                    key={j}
                    className="w-6 text-center text-[10px] font-mono text-slate-500 truncate"
                    title={`Key ${j}: "${formatTokenDisplay(tok)}"`}
                  >
                    {formatTokenDisplay(tok)}
                  </div>
                ))}
              </div>
              {matrix.map((row, i) => (
                <div key={i} className="flex items-center">
                  <div className="w-8 pr-2 text-right text-[10px] font-mono text-slate-500 truncate">
                    {formatTokenDisplay(attnTokens[i])}
                  </div>
                  {row.map((val, j) => {
                    const isMasked = j > i;
                    return (
                      <div
                        key={j}
                        className={`w-6 h-6 border border-white rounded-[2px] transition-colors ${isMasked ? 'bg-slate-50' : ''}`}
                        style={
                          isMasked
                            ? undefined
                            : { backgroundColor: `rgba(29, 78, 216, ${Math.max(0.05, Math.min(1, val))})` }
                        }
                        title={
                          isMasked
                            ? 'Masked (future token)'
                            : `Q "${formatTokenDisplay(attnTokens[i])}" → K "${formatTokenDisplay(attnTokens[j])}": ${val.toFixed(3)}`
                        }
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

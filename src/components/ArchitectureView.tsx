import { calculateParameterBreakdown, slugifyModelName } from '../ml/transformer';
import type { ActivationType, LRScheduleType, ModelConfig, OptimizerType, TrainingConfig } from '../ml/types';

interface ArchitectureViewProps {
  modelConfig: ModelConfig;
  trainingConfig: TrainingConfig;
  targetFolder: string;
  onChangeTargetFolder: (folder: string) => void;
  onChangeModelConfig: (patch: Partial<ModelConfig>) => void;
  onChangeTrainingConfig: (patch: Partial<TrainingConfig>) => void;
  onRebuildModel: () => void;
}

const EMBD_OPTIONS = [32, 48, 64, 128, 160];
const HEAD_OPTIONS = [1, 2, 4, 8];
const LAYER_OPTIONS = [1, 2, 3, 4, 6];
const BLOCK_OPTIONS = [16, 24, 32, 48, 64, 96];
const FFN_OPTIONS = [2, 3, 4];

export function ArchitectureView({
  modelConfig,
  trainingConfig,
  targetFolder,
  onChangeTargetFolder,
  onChangeModelConfig,
  onChangeTrainingConfig,
  onRebuildModel,
}: ArchitectureViewProps) {
  const breakdown = calculateParameterBreakdown(modelConfig);
  const validHeads = HEAD_OPTIONS.filter((h) => modelConfig.nEmbd % h === 0);

  const handleEmbdChange = (newEmbd: number) => {
    const nextHead = newEmbd % modelConfig.nHead === 0 ? modelConfig.nHead : Math.max(...HEAD_OPTIONS.filter((h) => newEmbd % h === 0));
    onChangeModelConfig({ nEmbd: newEmbd, nHead: nextHead });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Architecture & Optimizer</h1>
          <p className="text-sm text-slate-500 mt-1">
            Decoder-only causal transformer written in pure TypeScript with pre-layer normalization and analytical backpropagation.
          </p>
        </div>
        <button
          type="button"
          onClick={onRebuildModel}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Apply & Reinitialize Weights
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Controls */}
        <div className="lg:col-span-7 space-y-6">
          <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900">Model Identity & Placement</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="model-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Model Name
                </label>
                <input
                  id="model-name"
                  type="text"
                  value={modelConfig.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const slug = slugifyModelName(name);
                    onChangeModelConfig({ name, slug });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label htmlFor="repo-folder" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Target Folder in Repo
                </label>
                <input
                  id="repo-folder"
                  type="text"
                  value={targetFolder}
                  onChange={(e) => onChangeTargetFolder(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  placeholder="models/fold-core"
                />
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900">Transformer Dimensions</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">Transformer Layers</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {LAYER_OPTIONS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeModelConfig({ nLayers: val })}
                      className={`flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.nLayers === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">Embedding Width (d_model)</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {EMBD_OPTIONS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleEmbdChange(val)}
                      className={`flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.nEmbd === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Attention Heads (d_head = {modelConfig.nEmbd / modelConfig.nHead})
                </span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {validHeads.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeModelConfig({ nHead: val })}
                      className={`flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.nHead === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">Context Window (tokens)</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {BLOCK_OPTIONS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeModelConfig({ blockSize: val })}
                      className={`flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.blockSize === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  FFN Expansion (hidden = {modelConfig.nEmbd * modelConfig.ffnMult})
                </span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {FFN_OPTIONS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeModelConfig({ ffnMult: val })}
                      className={`flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.ffnMult === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">MLP Activation</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(['gelu', 'relu', 'tanh'] as ActivationType[]).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => onChangeModelConfig({ activation: act })}
                      className={`flex-1 py-1.5 text-xs font-mono uppercase font-medium rounded transition-colors cursor-pointer ${
                        modelConfig.activation === act
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="model-seed" className="block text-xs font-medium text-slate-700 mb-2">
                  Initialization Seed
                </label>
                <input
                  id="model-seed"
                  type="number"
                  value={modelConfig.seed}
                  onChange={(e) => onChangeModelConfig({ seed: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Optimizer & Schedule</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">Optimizer</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(['adamw', 'sgd'] as OptimizerType[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeTrainingConfig({ optimizer: opt })}
                      className={`flex-1 py-1.5 text-xs font-mono uppercase font-medium rounded transition-colors cursor-pointer ${
                        trainingConfig.optimizer === opt
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">LR Schedule</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(['cosine', 'constant'] as LRScheduleType[]).map((sched) => (
                    <button
                      key={sched}
                      type="button"
                      onClick={() => onChangeTrainingConfig({ lrSchedule: sched })}
                      className={`flex-1 py-1.5 text-xs capitalize font-medium rounded transition-colors cursor-pointer ${
                        trainingConfig.lrSchedule === sched
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sched}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="cfg-wd" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Weight Decay
                </label>
                <input
                  id="cfg-wd"
                  type="number"
                  step="0.005"
                  min="0"
                  max="0.5"
                  value={trainingConfig.weightDecay}
                  onChange={(e) => onChangeTrainingConfig({ weightDecay: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label htmlFor="cfg-clip" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Gradient Clip (L2)
                </label>
                <input
                  id="cfg-clip"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="10"
                  value={trainingConfig.gradClip}
                  onChange={(e) => onChangeTrainingConfig({ gradClip: Math.max(0.1, Number(e.target.value) || 1) })}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Diagram & Parameter Table */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-slate-200 rounded-lg bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Forward Pass Topology</h2>
            <svg viewBox="0 0 360 280" className="w-full h-auto block" role="img" aria-label="Transformer architecture flow diagram">
              <defs>
                <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8" />
                </marker>
              </defs>
              {/* Token + Pos Embedding */}
              <rect x="65" y="10" width="230" height="36" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="180" y="27" textAnchor="middle" className="fill-slate-900 text-[11px] font-semibold">Token + Position Embeddings</text>
              <text x="180" y="40" textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                [{modelConfig.vocabSize}, {modelConfig.nEmbd}] + [{modelConfig.blockSize}, {modelConfig.nEmbd}]
              </text>

              <line x1="180" y1="46" x2="180" y2="66" stroke="#94a3b8" strokeWidth="1.25" markerEnd="url(#arrow)" />

              {/* Repeated Transformer Block */}
              <rect x="40" y="68" width="280" height="126" rx="8" fill="#ffffff" stroke="#2563eb" strokeDasharray="4 3" />
              <text x="52" y="84" className="fill-blue-700 text-[10px] font-mono font-semibold">
                × {modelConfig.nLayers} Transformer {modelConfig.nLayers === 1 ? 'Block' : 'Blocks'}
              </text>

              <rect x="65" y="94" width="230" height="38" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
              <text x="180" y="111" textAnchor="middle" className="fill-slate-900 text-[11px] font-semibold">Pre-Norm · Causal Self-Attention</text>
              <text x="180" y="124" textAnchor="middle" className="fill-blue-800 text-[10px] font-mono">
                {modelConfig.nHead} heads × d={modelConfig.nEmbd / modelConfig.nHead} · Residual
              </text>

              <line x1="180" y1="132" x2="180" y2="146" stroke="#94a3b8" strokeWidth="1.25" markerEnd="url(#arrow)" />

              <rect x="65" y="148" width="230" height="36" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="180" y="164" textAnchor="middle" className="fill-slate-900 text-[11px] font-semibold">Pre-Norm · Feed-Forward ({modelConfig.activation.toUpperCase()})</text>
              <text x="180" y="177" textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                {modelConfig.nEmbd} → {modelConfig.nEmbd * modelConfig.ffnMult} → {modelConfig.nEmbd} · Residual
              </text>

              <line x1="180" y1="194" x2="180" y2="214" stroke="#94a3b8" strokeWidth="1.25" markerEnd="url(#arrow)" />

              {/* Final LN + LM Head */}
              <rect x="65" y="216" width="230" height="38" rx="6" fill="#0f172a" />
              <text x="180" y="233" textAnchor="middle" className="fill-white text-[11px] font-semibold">Final LayerNorm → LM Head</text>
              <text x="180" y="246" textAnchor="middle" className="fill-slate-300 text-[10px] font-mono">
                [{modelConfig.nEmbd}, {modelConfig.vocabSize}] → Cross-Entropy Loss
              </text>
            </svg>
          </div>

          <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Parameter Breakdown</h2>
              <span className="text-xs font-mono font-semibold tabular-nums text-slate-900">
                {breakdown.total.toLocaleString()} total
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                    <th className="py-2 px-4 font-medium">Component</th>
                    <th className="py-2 px-4 font-medium text-right">Count</th>
                    <th className="py-2 px-4 font-medium text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {breakdown.items.map((item) => (
                    <tr key={item.group}>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-800">{item.group}</p>
                        <p className="text-[11px] font-mono text-slate-400">{item.shape}</p>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {item.count.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {item.percent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

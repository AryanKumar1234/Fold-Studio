import { useRef } from 'react';
import { Play, Pause, RotateCcw, FastForward, StepForward, ArrowRight } from 'lucide-react';
import { LossChart } from './LossChart';
import type { ModelConfig, TrainingConfig, TrainingStepMetric } from '../ml/types';

interface TrainingViewProps {
  modelConfig: ModelConfig;
  trainingConfig: TrainingConfig;
  parameterCount: number;
  isTraining: boolean;
  pausing: boolean;
  step: number;
  tokensSeen: number;
  lastTrainLoss: number | null;
  lastValLoss: number | null;
  history: TrainingStepMetric[];
  liveSample: string;
  weightStats: { min: number; max: number; meanAbs: number; std: number; histogram: number[] };
  datasetName: string;
  onToggleTrain: () => void;
  onStepOnce: () => void;
  onRunBurst: () => void;
  onResetModel: () => void;
  onChangeTrainingConfig: (patch: Partial<TrainingConfig>) => void;
  onOpenPlayground: () => void;
  onOpenRepo: () => void;
  isLoadingWeights?: boolean;
}

export function TrainingView({
  modelConfig,
  trainingConfig,
  parameterCount,
  isTraining, pausing,
  step,
  tokensSeen,
  lastTrainLoss,
  lastValLoss,
  history,
  liveSample,
  weightStats,
  datasetName,
  onToggleTrain,
  onStepOnce,
  onRunBurst,
  onResetModel,
  onChangeTrainingConfig,
  onOpenPlayground,
  onOpenRepo,
  isLoadingWeights = false,
}: TrainingViewProps) {
  const maxHist = Math.max(...weightStats.histogram, 1);
  const progressPct = Math.min(100, Math.round((step / Math.max(1, trainingConfig.maxSteps)) * 100));
  const recentRows = history.slice(-8).reverse();
  const reset = useRef<HTMLDialogElement>(null);
  const ready = !isTraining && !isLoadingWeights;

  return (
    <div className="train-view space-y-5">
      <section className="train-overview">
        <div className="train-heading">
          <h1>{modelConfig.name}</h1>
          <span role="status">{isTraining && <i className="running"/>}
            {isLoadingWeights ? 'Loading' : pausing ? 'Pausing' : isTraining ? 'Training' : step >= trainingConfig.maxSteps ? 'Complete' : step ? 'Paused' : 'Ready'}
          </span>
        </div>
        <p>{datasetName} · {modelConfig.nLayers} layers · {modelConfig.nHead} heads</p>
        <div className="train-progress">
          <span>Step <strong>{step.toLocaleString()}</strong> / {trainingConfig.maxSteps.toLocaleString()}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="train-track"><div style={{transform:'scaleX('+progressPct/100+')'}}/></div>
        <div className="train-controls">
          <button className="primary" disabled={pausing || isLoadingWeights} onClick={onToggleTrain}>
            {isTraining ? <Pause size={16}/> : <Play size={16}/>}
            {pausing ? 'Finishing step…' : isTraining ? 'Pause Training' : step >= trainingConfig.maxSteps ? 'Continue +100' : step ? 'Resume Training' : 'Start Training'}
          </button>
          <button disabled={!ready} onClick={onStepOnce}><StepForward size={16}/>Step +1</button>
          <button disabled={!ready} onClick={onRunBurst}><FastForward size={16}/>Run +20</button>
        </div>
      </section>

      <div className="train-metrics">
        <div><span>Training loss</span><strong>{lastTrainLoss?.toFixed(5) ?? '—'}</strong></div>
        <div><span>Validation loss</span><strong>{lastValLoss?.toFixed(5) ?? '—'}</strong></div>
        <div><span>Parameters</span><strong>{parameterCount.toLocaleString()}</strong></div>
        <div><span>Tokens seen</span><strong>{tokensSeen.toLocaleString()}</strong></div>
      </div>

      {/* Main focal chart + right-rail controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          <LossChart history={history} maxSteps={trainingConfig.maxSteps} />

          {/* Recent Training Log Table */}
          <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Recent Optimizer Steps</h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {history.length} total recorded
              </span>
            </div>
            {recentRows.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                Metrics will appear here once optimization begins.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                      <th className="py-2.5 px-4 font-medium">Step</th>
                      <th className="py-2.5 px-4 font-medium text-right">Train Loss</th>
                      <th className="py-2.5 px-4 font-medium text-right">Val Loss</th>
                      <th className="py-2.5 px-4 font-medium text-right">Grad Norm</th>
                      <th className="py-2.5 px-4 font-medium text-right">Learning Rate</th>
                      <th className="py-2.5 px-4 font-medium text-right">ms/step</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums text-slate-700">
                    {recentRows.map((row) => (
                      <tr key={row.step} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2 px-4 font-medium text-slate-900">{row.step}</td>
                        <td className="py-2 px-4 text-right">{row.trainLoss.toFixed(4)}</td>
                        <td className="py-2 px-4 text-right text-amber-700">
                          {row.valLoss !== null ? row.valLoss.toFixed(4) : '—'}
                        </td>
                        <td className="py-2 px-4 text-right">{row.gradNorm.toFixed(3)}</td>
                        <td className="py-2 px-4 text-right">{row.learningRate.toExponential(2)}</td>
                        <td className="py-2 px-4 text-right text-slate-500">{row.msPerStep.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right rail */}
        <div className="xl:col-span-4 space-y-6">
          {/* Quick Hyperparameters */}
          <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Run Parameters</h2>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="quick-lr" className="text-slate-600">Learning Rate</label>
                <span className="font-mono tabular-nums text-slate-900">{trainingConfig.learningRate.toFixed(4)}</span>
              </div>
              <input
                id="quick-lr"
                type="range"
                min={0.0005}
                max={0.02}
                step={0.0005}
                value={trainingConfig.learningRate}
                onChange={(e) => onChangeTrainingConfig({ learningRate: Number(e.target.value) })}
                className="w-full accent-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="quick-batch" className="text-slate-600">Batch Size</label>
                <span className="font-mono tabular-nums text-slate-900">{trainingConfig.batchSize}</span>
              </div>
              <input
                id="quick-batch"
                type="range"
                min={1}
                max={8}
                step={1}
                value={trainingConfig.batchSize}
                onChange={(e) => onChangeTrainingConfig({ batchSize: Number(e.target.value) })}
                className="w-full accent-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="quick-steps" className="text-slate-600">Target Steps</label>
                <span className="font-mono tabular-nums text-slate-900">{trainingConfig.maxSteps}</span>
              </div>
              <input
                id="quick-steps"
                type="range"
                min={40}
                max={Math.max(600, trainingConfig.maxSteps)}
                step={20}
                value={trainingConfig.maxSteps}
                onChange={(e) => onChangeTrainingConfig({ maxSteps: Number(e.target.value) })}
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          {/* Live Sample Output */}
          <div className="border border-slate-200 rounded-lg bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900">Latest Sample Output</h2>
              <button
                type="button"
                onClick={onOpenPlayground}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Playground
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
            <pre className="p-3 bg-slate-50 border border-slate-200 rounded-md font-mono text-xs text-slate-800 whitespace-pre-wrap break-words min-h-[96px]">
              {liveSample || 'Start training to watch token predictions sharpen from random noise into structured text.'}
            </pre>
          </div>

          {/* Weight Histogram */}
          <div className="border border-slate-200 rounded-lg bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Weight Distribution</h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              std {weightStats.std.toFixed(4)} · mean |w| {weightStats.meanAbs.toFixed(4)}
            </p>
            <div className="mt-4 h-20 flex items-end gap-0.5" aria-label="Weight value histogram">
              {weightStats.histogram.map((count, i) => (
                <div
                  key={i}
                  className="flex-1 bg-slate-800/80 rounded-t-[1px] origin-bottom transition-transform duration-150"
                  style={{height:"100%", transform:"scaleY("+Math.max(.02,count/maxHist)+")"}}
                  title={`Bin ${i + 1}: ${count} parameters`}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
              <span>{weightStats.min.toFixed(3)}</span>
              <span>{weightStats.max.toFixed(3)}</span>
            </div>
          </div>

          <div className="train-reset">
            <small>{modelConfig.activation.toUpperCase()} · Width {modelConfig.nEmbd} · {trainingConfig.optimizer.toUpperCase()} · {trainingConfig.lrSchedule} LR</small>
            <button onClick={() => reset.current?.showModal()} disabled={!ready}><RotateCcw size={15}/>Reset weights</button>
            <dialog className="studio-confirm" ref={reset} aria-label="Reset weights">
              <h2>Reset {modelConfig.name}?</h2>
              <p>This resets training progress and starts a new Fold Core chat. Your saved chats, dataset and downloads stay on this device.</p>
              <footer>
                <button onClick={() => reset.current?.close()}>Cancel</button>
                <button onClick={() => {reset.current?.close(); onResetModel();}}>Reset weights</button>
              </footer>
            </dialog>
          </div>

          {/* Repo Export Shortcut */}
          <div className="border border-slate-200 rounded-lg bg-slate-50/70 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Ready for Fold AI</p>
              <p className="text-xs text-slate-500 mt-0.5">Export alongside existing repo files</p>
            </div>
            <button
              type="button"
              onClick={onOpenRepo}
              className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Repo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

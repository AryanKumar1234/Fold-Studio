import { memo, useMemo, useState, useEffect } from 'react';
import type { TrainingStepMetric } from '../ml/types';

interface LossChartProps {
  history: TrainingStepMetric[];
  maxSteps: number;
}

export const LossChart = memo(function LossChart({ history, maxSteps }: LossChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [metricView, setMetricView] = useState<'loss' | 'grad'>('loss');

  const [compact, setCompact] = useState(() => matchMedia('(max-width: 640px)').matches);
  useEffect(() => {
    const query = matchMedia('(max-width: 640px)');
    const resize = () => setCompact(query.matches);
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);
  const chart = useMemo(() => {
    const width = compact ? 354 : 760;
    const height = compact ? 182 : 250;
    const padL = 48;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    if (history.length === 0) {
      return { width, height, padL, padR, padT, padB, plotW, plotH, empty: true as const };
    }

    const xMax = Math.max(maxSteps, history[history.length - 1].step, 10);
    const xScale = (step: number) => padL + (step / xMax) * plotW;

    let yMin = 0;
    let yMax = 1;

    if (metricView === 'loss') {
      const vals: number[] = [];
      for (const h of history) {
        vals.push(h.trainLoss);
        if (h.valLoss !== null) vals.push(h.valLoss);
      }
      const rawMax = Math.max(...vals, 0.5);
      const rawMin = Math.min(...vals, 0);
      yMin = Math.max(0, Math.floor((rawMin - 0.1) * 4) / 4);
      yMax = Math.ceil((rawMax + 0.15) * 4) / 4;
      if (yMax <= yMin) yMax = yMin + 1;
    } else {
      const rawMax = Math.max(...history.map((h) => h.gradNorm), 0.5);
      yMin = 0;
      yMax = Math.ceil(rawMax * 1.15 * 10) / 10;
    }

    const yScale = (val: number) => padT + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

    const trainPath = history
      .map((h, idx) => `${idx === 0 ? 'M' : 'L'} ${xScale(h.step).toFixed(2)} ${yScale(metricView === 'loss' ? h.trainLoss : h.gradNorm).toFixed(2)}`)
      .join(' ');

    const valPoints = history.filter((h) => h.valLoss !== null);
    const valPath =
      metricView === 'loss' && valPoints.length > 0
        ? valPoints
            .map((h, idx) => `${idx === 0 ? 'M' : 'L'} ${xScale(h.step).toFixed(2)} ${yScale(h.valLoss as number).toFixed(2)}`)
            .join(' ')
        : '';

    const areaPath = `${trainPath} L ${xScale(history[history.length - 1].step).toFixed(2)} ${(padT + plotH).toFixed(2)} L ${xScale(history[0].step).toFixed(2)} ${(padT + plotH).toFixed(2)} Z`;

    const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
    const xTicks = Array.from({ length: 5 }, (_, i) => Math.round((xMax * i) / 4));

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      empty: false as const,
      xScale,
      yScale,
      trainPath,
      valPath,
      areaPath,
      valPoints,
      yTicks,
      xTicks,
    };
  }, [history, maxSteps, metricView, compact]);

  const activePoint = hoverIdx !== null && history[hoverIdx] ? history[hoverIdx] : null;

  return (
    <div className="border border-slate-200 rounded-lg bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {metricView === 'loss' ? 'Loss curve' : 'Gradient norm'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {metricView === 'loss'
              ? <><span style={{color:'#ab482a'}}>● Training</span>　<span style={{color:'#377674'}}>● Validation</span></>
              : 'Raw pre-clip gradient norm per optimizer step'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="tablist" aria-label="Chart metric selector">
          <button
            type="button"
            role="tab"
            aria-selected={metricView === 'loss'}
            onClick={() => setMetricView('loss')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricView === 'loss'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Loss
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metricView === 'grad'}
            onClick={() => setMetricView('grad')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricView === 'grad'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Grad Norm
          </button>
        </div>
      </div>

      {chart.empty ? (
        <div className="h-[250px] flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-md bg-slate-50/60 text-center px-6">
          <p className="text-sm font-medium text-slate-700">No training steps recorded yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Press Start Training or run a single step to measure real forward cross-entropy loss and update the weights.
          </p>
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            className="w-full h-auto block select-none"
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * chart.width;
              let best = 0;
              let bestDist = Infinity;
              for (let i = 0; i < history.length; i += 1) {
                const dist = Math.abs(chart.xScale(history[i].step) - relX);
                if (dist < bestDist) {
                  bestDist = dist;
                  best = i;
                }
              }
              setHoverIdx(best);
            }}
            role="img"
            aria-label={metricView === 'loss' ? 'Training and validation loss chart' : 'Gradient norm chart'}
          >
            {chart.yTicks.map((tick) => {
              const y = chart.yScale(tick);
              return (
                <g key={tick}>
                  <line
                    x1={chart.padL}
                    x2={chart.width - chart.padR}
                    y1={y}
                    y2={y}
                    stroke="#ebe8e3"
                    strokeWidth={1}
                  />
                  <text
                    x={chart.padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {tick.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {chart.xTicks.map((tick) => {
              const x = chart.xScale(tick);
              return (
                <text
                  key={tick}
                  x={x}
                  y={chart.height - 10}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              );
            })}

            <path
              d={chart.areaPath}
              fill={metricView === 'loss' ? 'rgba(189, 81, 48, 0.09)' : 'rgba(15, 23, 42, 0.05)'}
            />

            <path
              d={chart.trainPath}
              fill="none"
              stroke={metricView === 'loss' ? '#bd5130' : '#0f172a'}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {chart.valPath && (
              <path
                d={chart.valPath}
                fill="none"
                stroke="#377674"
                strokeWidth={1.75}
                strokeDasharray="4 3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {metricView === 'loss' &&
              chart.valPoints.map((pt) => (
                <circle
                  key={pt.step}
                  cx={chart.xScale(pt.step)}
                  cy={chart.yScale(pt.valLoss as number)}
                  r={2.5}
                  fill="#377674"
                />
              ))}

            {activePoint && (
              <g>
                <line
                  x1={chart.xScale(activePoint.step)}
                  x2={chart.xScale(activePoint.step)}
                  y1={chart.padT}
                  y2={chart.padT + chart.plotH}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
                <circle
                  cx={chart.xScale(activePoint.step)}
                  cy={chart.yScale(metricView === 'loss' ? activePoint.trainLoss : activePoint.gradNorm)}
                  r={4}
                  fill={metricView === 'loss' ? '#bd5130' : '#0f172a'}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              </g>
            )}
          </svg>

          {activePoint && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
              <span className="font-semibold text-slate-900">Step {activePoint.step}</span>
              <span>Train {activePoint.trainLoss.toFixed(4)}</span>
              <span>Val {activePoint.valLoss !== null ? activePoint.valLoss.toFixed(4) : '—'}</span>
              <span>Grad {activePoint.gradNorm.toFixed(3)}</span>
              <span>LR {activePoint.learningRate.toExponential(2)}</span>
              <span>{activePoint.msPerStep.toFixed(1)} ms/step</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

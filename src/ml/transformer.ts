import type { CharTokenizer } from './tokenizer';
import type {
  ActivationType,
  AttentionSnapshot,
  CheckpointData,
  GenerationResult,
  GenerationStepInfo,
  ModelConfig,
  ParameterBreakdownItem,
  TokenCandidate,
  TrainingConfig,
} from './types';

const LN_EPS = 1e-5;
const GELU_C = Math.sqrt(2 / Math.PI);
const GELU_K = 0.044715;

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function initNormal(len: number, std: number, rng: () => number): Float64Array {
  const arr = new Float64Array(len);
  for (let i = 0; i < len; i += 1) {
    arr[i] = gaussian(rng) * std;
  }
  return arr;
}

function initFill(len: number, val: number): Float64Array {
  const arr = new Float64Array(len);
  if (val !== 0) arr.fill(val);
  return arr;
}

export function slugifyModelName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'fold-nano';
}

export function calculateParameterBreakdown(config: ModelConfig): {
  total: number;
  items: ParameterBreakdownItem[];
} {
  const V = config.vocabSize;
  const B = config.blockSize;
  const D = config.nEmbd;
  const L = config.nLayers;
  const M = D * config.ffnMult;

  const tokCount = V * D;
  const posCount = B * D;
  const attnPerLayer = 4 * (D * D + D);
  const ffnPerLayer = D * M + M + M * D + D;
  const lnPerLayer = 4 * D;
  const finalLn = 2 * D;
  const headCount = D * V + V;

  const total =
    tokCount +
    posCount +
    L * (attnPerLayer + ffnPerLayer + lnPerLayer) +
    finalLn +
    headCount;

  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);

  return {
    total,
    items: [
      { group: 'Token Embedding', shape: `[${V}, ${D}]`, count: tokCount, percent: pct(tokCount) },
      { group: 'Position Embedding', shape: `[${B}, ${D}]`, count: posCount, percent: pct(posCount) },
      { group: `Self-Attention (×${L})`, shape: `4 × [${D}, ${D}] + b`, count: L * attnPerLayer, percent: pct(L * attnPerLayer) },
      { group: `Feed-Forward MLP (×${L})`, shape: `[${D}, ${M}] → [${M}, ${D}]`, count: L * ffnPerLayer, percent: pct(L * ffnPerLayer) },
      { group: `LayerNorms (×${L * 2 + 1})`, shape: `γ, β ∈ ℝ^${D}`, count: L * lnPerLayer + finalLn, percent: pct(L * lnPerLayer + finalLn) },
      { group: 'Language Model Head', shape: `[${D}, ${V}] + b`, count: headCount, percent: pct(headCount) },
    ],
  };
}

export function computeLearningRate(step: number, cfg: TrainingConfig): number {
  const peak = cfg.learningRate;
  const minLr = peak * 0.1;
  if (cfg.lrSchedule === 'constant') {
    if (cfg.warmupSteps > 0 && step < cfg.warmupSteps) {
      return peak * ((step + 1) / cfg.warmupSteps);
    }
    return peak;
  }
  if (cfg.warmupSteps > 0 && step < cfg.warmupSteps) {
    return peak * ((step + 1) / cfg.warmupSteps);
  }
  const decaySteps = Math.max(1, cfg.maxSteps - cfg.warmupSteps);
  const progress = Math.min(1, Math.max(0, (step - cfg.warmupSteps) / decaySteps));
  const cosine = 0.5 * (1 + Math.cos(Math.PI * progress));
  return minLr + cosine * (peak - minLr);
}

interface LayerParams {
  ln1G: Float64Array;
  ln1B: Float64Array;
  wq: Float64Array;
  bq: Float64Array;
  wk: Float64Array;
  bk: Float64Array;
  wv: Float64Array;
  bv: Float64Array;
  wo: Float64Array;
  bo: Float64Array;
  ln2G: Float64Array;
  ln2B: Float64Array;
  w1: Float64Array;
  b1: Float64Array;
  w2: Float64Array;
  b2: Float64Array;
}

interface DecodeCache {
  length: number;
  layers: { key: Float64Array; value: Float64Array }[];
}

interface LayerCache {
  xIn: Float64Array;
  ln1: LnCache;
  q: Float64Array;
  k: Float64Array;
  v: Float64Array;
  probs: Float64Array; // [H * T * T]
  ctx: Float64Array;
  attnOut: Float64Array;
  res1: Float64Array;
  ln2: LnCache;
  ffnPre: Float64Array;
  ffnAct: Float64Array;
  ffnOut: Float64Array;
}

interface LnCache {
  xHat: Float64Array;
  invStd: Float64Array;
  out: Float64Array;
}

function layerNormForward(
  x: Float64Array,
  g: Float64Array,
  b: Float64Array,
  T: number,
  D: number,
): LnCache {
  const xHat = new Float64Array(T * D);
  const invStd = new Float64Array(T);
  const out = new Float64Array(T * D);

  for (let t = 0; t < T; t += 1) {
    const off = t * D;
    let sum = 0;
    for (let i = 0; i < D; i += 1) sum += x[off + i];
    const mean = sum / D;
    let vSum = 0;
    for (let i = 0; i < D; i += 1) {
      const diff = x[off + i] - mean;
      vSum += diff * diff;
    }
    const inv = 1 / Math.sqrt(vSum / D + LN_EPS);
    invStd[t] = inv;
    for (let i = 0; i < D; i += 1) {
      const h = (x[off + i] - mean) * inv;
      xHat[off + i] = h;
      out[off + i] = g[i] * h + b[i];
    }
  }
  return { xHat, invStd, out };
}

function layerNormBackward(
  dy: Float64Array,
  cache: LnCache,
  g: Float64Array,
  dx: Float64Array,
  dg: Float64Array,
  db: Float64Array,
  T: number,
  D: number,
): void {
  const { xHat, invStd } = cache;
  for (let t = 0; t < T; t += 1) {
    const off = t * D;
    const inv = invStd[t];
    let sumDxhat = 0;
    let sumDxhatXhat = 0;
    for (let i = 0; i < D; i += 1) {
      const dyVal = dy[off + i];
      const xh = xHat[off + i];
      dg[i] += dyVal * xh;
      db[i] += dyVal;
      const dxhat = dyVal * g[i];
      sumDxhat += dxhat;
      sumDxhatXhat += dxhat * xh;
    }
    const scale = inv / D;
    for (let i = 0; i < D; i += 1) {
      const dxhat = dy[off + i] * g[i];
      dx[off + i] += scale * (D * dxhat - sumDxhat - xHat[off + i] * sumDxhatXhat);
    }
  }
}

function linearForward(
  x: Float64Array,
  w: Float64Array,
  b: Float64Array,
  T: number,
  inDim: number,
  outDim: number,
): Float64Array {
  const out = new Float64Array(T * outDim);
  for (let t = 0; t < T; t += 1) {
    const xOff = t * inDim;
    const oOff = t * outDim;
    for (let o = 0; o < outDim; o += 1) {
      out[oOff + o] = b[o];
    }
    for (let i = 0; i < inDim; i += 1) {
      const xi = x[xOff + i];
      const wOff = i * outDim;
      for (let o = 0; o < outDim; o += 1) {
        out[oOff + o] += xi * w[wOff + o];
      }
    }
  }
  return out;
}

function linearBackward(
  dy: Float64Array,
  x: Float64Array,
  w: Float64Array,
  dx: Float64Array,
  dw: Float64Array,
  db: Float64Array,
  T: number,
  inDim: number,
  outDim: number,
): void {
  for (let t = 0; t < T; t += 1) {
    const xOff = t * inDim;
    const yOff = t * outDim;
    for (let o = 0; o < outDim; o += 1) {
      db[o] += dy[yOff + o];
    }
    for (let i = 0; i < inDim; i += 1) {
      const xi = x[xOff + i];
      const wOff = i * outDim;
      let acc = 0;
      for (let o = 0; o < outDim; o += 1) {
        const dyo = dy[yOff + o];
        dw[wOff + o] += xi * dyo;
        acc += dyo * w[wOff + o];
      }
      dx[xOff + i] += acc;
    }
  }
}

function activateForward(x: Float64Array, type: ActivationType): Float64Array {
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i += 1) {
    const v = x[i];
    if (type === 'relu') {
      out[i] = v > 0 ? v : 0;
    } else if (type === 'tanh') {
      out[i] = Math.tanh(v);
    } else {
      const u = GELU_C * (v + GELU_K * v * v * v);
      out[i] = 0.5 * v * (1 + Math.tanh(u));
    }
  }
  return out;
}

function activateBackward(
  dy: Float64Array,
  pre: Float64Array,
  type: ActivationType,
): Float64Array {
  const dx = new Float64Array(pre.length);
  for (let i = 0; i < pre.length; i += 1) {
    const v = pre[i];
    if (type === 'relu') {
      dx[i] = v > 0 ? dy[i] : 0;
    } else if (type === 'tanh') {
      const th = Math.tanh(v);
      dx[i] = dy[i] * (1 - th * th);
    } else {
      const u = GELU_C * (v + GELU_K * v * v * v);
      const th = Math.tanh(u);
      const du = GELU_C * (1 + 3 * GELU_K * v * v);
      const grad = 0.5 * (1 + th) + 0.5 * v * (1 - th * th) * du;
      dx[i] = dy[i] * grad;
    }
  }
  return dx;
}

function softmaxArray(logits: Float64Array, offset: number, length: number): Float64Array {
  let maxVal = -Infinity;
  for (let i = 0; i < length; i += 1) {
    const v = logits[offset + i];
    if (v > maxVal) maxVal = v;
  }
  const out = new Float64Array(length);
  let sum = 0;
  for (let i = 0; i < length; i += 1) {
    const e = Math.exp(logits[offset + i] - maxVal);
    out[i] = e;
    sum += e;
  }
  const inv = sum > 0 ? 1 / sum : 0;
  for (let i = 0; i < length; i += 1) out[i] *= inv;
  return out;
}

export class FoldTransformer {
  public readonly config: ModelConfig;
  public tokEmb: Float64Array;
  public posEmb: Float64Array;
  public layers: LayerParams[];
  public lnfG: Float64Array;
  public lnfB: Float64Array;
  public lmHead: Float64Array;
  public lmBias: Float64Array;

  public step = 0;
  public tokensSeen = 0;
  public lastTrainLoss: number | null = null;
  public lastValLoss: number | null = null;

  private readonly paramEntries: Array<{ key: string; array: Float64Array; decay: boolean }>;
  private readonly gradMap: Map<string, Float64Array>;
  private readonly mMap: Map<string, Float64Array>;
  private readonly vMap: Map<string, Float64Array>;

  constructor(config: ModelConfig, weights?: Float32Array) {
    if (config.nEmbd % config.nHead !== 0) {
      throw new Error(`nEmbd (${config.nEmbd}) must be divisible by nHead (${config.nHead})`);
    }
    this.config = { ...config };
    const rng = createSeededRng(config.seed);
    const V = config.vocabSize;
    const B = config.blockSize;
    const D = config.nEmbd;
    const M = D * config.ffnMult;
    const embStd = 0.04;
    const resScale = 1 / Math.sqrt(2 * Math.max(1, config.nLayers));

    // A checkpoint replaces every weight. Skip a million Gaussian samples at startup.
    const normal = (length: number, scale: number) =>
      weights ? new Float64Array(length) : initNormal(length, scale, rng);
    this.tokEmb = normal(V * D, embStd);
    this.posEmb = normal(B * D, embStd);
    this.layers = [];
    for (let l = 0; l < config.nLayers; l += 1) {
      const attnStd = 1 / Math.sqrt(D);
      const ffnInStd = 1 / Math.sqrt(D);
      const ffnOutStd = (1 / Math.sqrt(M)) * resScale;
      this.layers.push({
        ln1G: initFill(D, 1),
        ln1B: initFill(D, 0),
        wq: normal(D * D, attnStd * 0.5),
        bq: initFill(D, 0),
        wk: normal(D * D, attnStd * 0.5),
        bk: initFill(D, 0),
        wv: normal(D * D, attnStd * 0.5),
        bv: initFill(D, 0),
        wo: normal(D * D, attnStd * resScale * 0.5),
        bo: initFill(D, 0),
        ln2G: initFill(D, 1),
        ln2B: initFill(D, 0),
        w1: normal(D * M, ffnInStd * 0.5),
        b1: initFill(M, 0),
        w2: normal(M * D, ffnOutStd * 0.5),
        b2: initFill(D, 0),
      });
    }
    this.lnfG = initFill(D, 1);
    this.lnfB = initFill(D, 0);
    this.lmHead = normal(D * V, 1 / Math.sqrt(D) * 0.5);
    this.lmBias = initFill(V, 0);

    this.paramEntries = [
      { key: 'tokEmb', array: this.tokEmb, decay: true },
      { key: 'posEmb', array: this.posEmb, decay: true },
    ];
    this.layers.forEach((layer, idx) => {
      this.paramEntries.push(
        { key: `l${idx}.ln1G`, array: layer.ln1G, decay: false },
        { key: `l${idx}.ln1B`, array: layer.ln1B, decay: false },
        { key: `l${idx}.wq`, array: layer.wq, decay: true },
        { key: `l${idx}.bq`, array: layer.bq, decay: false },
        { key: `l${idx}.wk`, array: layer.wk, decay: true },
        { key: `l${idx}.bk`, array: layer.bk, decay: false },
        { key: `l${idx}.wv`, array: layer.wv, decay: true },
        { key: `l${idx}.bv`, array: layer.bv, decay: false },
        { key: `l${idx}.wo`, array: layer.wo, decay: true },
        { key: `l${idx}.bo`, array: layer.bo, decay: false },
        { key: `l${idx}.ln2G`, array: layer.ln2G, decay: false },
        { key: `l${idx}.ln2B`, array: layer.ln2B, decay: false },
        { key: `l${idx}.w1`, array: layer.w1, decay: true },
        { key: `l${idx}.b1`, array: layer.b1, decay: false },
        { key: `l${idx}.w2`, array: layer.w2, decay: true },
        { key: `l${idx}.b2`, array: layer.b2, decay: false },
      );
    });
    this.paramEntries.push(
      { key: 'lnfG', array: this.lnfG, decay: false },
      { key: 'lnfB', array: this.lnfB, decay: false },
      { key: 'lmHead', array: this.lmHead, decay: true },
      { key: 'lmBias', array: this.lmBias, decay: false },
    );

    this.gradMap = new Map();
    this.mMap = new Map();
    this.vMap = new Map();
    if (weights) this.loadWeightsBinary(weights);
  }

  get parameterCount(): number {
    let total = 0;
    for (const entry of this.paramEntries) total += entry.array.length;
    return total;
  }

  getNamedParams(): Array<{ key: string; array: Float64Array }> {
    return this.paramEntries.map((e) => ({ key: e.key, array: e.array }));
  }

  getGrad(key: string): Float64Array {
    let g = this.gradMap.get(key);
    if (!g) {
      const param = this.paramEntries.find(entry => entry.key === key);
      if (param) {
        g = new Float64Array(param.array.length);
        this.gradMap.set(key, g);
      }
    }
    if (!g) throw new Error(`Unknown parameter key: ${key}`);
    return g;
  }

  zeroGrads(): void {
    for (const grad of this.gradMap.values()) {
      grad.fill(0);
    }
  }

  private forwardWithCache(inputIds: number[], prior?: DecodeCache): {
    T: number;
    logits: Float64Array;
    layerCaches: LayerCache[];
    lnfCache: LnCache;
  } {
    const { nEmbd: D, nHead: H, ffnMult, vocabSize: V, blockSize, activation } = this.config;
    const M = D * ffnMult;
    const T = inputIds.length;
    const offset = prior?.length ?? 0;
    const width = offset + T;
    if (T === 0 || width > blockSize) {
      throw new Error(`Input length ${T} out of bounds [1, ${blockSize}]`);
    }
    const Dh = D / H;
    const scale = 1 / Math.sqrt(Dh);

    let x = new Float64Array(T * D);
    for (let t = 0; t < T; t += 1) {
      const tok = inputIds[t];
      const tokOff = tok * D;
      const posOff = t * D;
      for (let d = 0; d < D; d += 1) {
        x[posOff + d] = this.tokEmb[tokOff + d] + this.posEmb[offset * D + posOff + d];
      }
    }

    const layerCaches: LayerCache[] = [];
    for (let l = 0; l < this.layers.length; l += 1) {
      const lp = this.layers[l];
      const xIn = x;
      const ln1 = layerNormForward(xIn, lp.ln1G, lp.ln1B, T, D);

      const q = linearForward(ln1.out, lp.wq, lp.bq, T, D, D);
      let k = linearForward(ln1.out, lp.wk, lp.bk, T, D, D);
      let v = linearForward(ln1.out, lp.wv, lp.bv, T, D, D);

      if (prior) {
        const layer = prior.layers[l];
        layer.key.set(k, offset * D);
        layer.value.set(v, offset * D);
        k = layer.key;
        v = layer.value;
      }
      const probs = new Float64Array(H * T * width);
      const ctx = new Float64Array(T * D);

      for (let h = 0; h < H; h += 1) {
        const hdOff = h * Dh;
        const pHeadOff = h * T * width;
        for (let i = 0; i < T; i += 1) {
          const qOff = i * D + hdOff;
          const pRowOff = pHeadOff + i * width;
          let maxScore = -Infinity;
          for (let j = 0; j <= offset + i; j += 1) {
            const kOff = j * D + hdOff;
            let s = 0;
            for (let d = 0; d < Dh; d += 1) {
              s += q[qOff + d] * k[kOff + d];
            }
            s *= scale;
            probs[pRowOff + j] = s;
            if (s > maxScore) maxScore = s;
          }
          let sumExp = 0;
          for (let j = 0; j <= offset + i; j += 1) {
            const e = Math.exp(probs[pRowOff + j] - maxScore);
            probs[pRowOff + j] = e;
            sumExp += e;
          }
          const invSum = 1 / sumExp;
          for (let j = 0; j <= offset + i; j += 1) {
            probs[pRowOff + j] *= invSum;
          }
          const cOff = i * D + hdOff;
          for (let j = 0; j <= offset + i; j += 1) {
            const p = probs[pRowOff + j];
            const vOff = j * D + hdOff;
            for (let d = 0; d < Dh; d += 1) {
              ctx[cOff + d] += p * v[vOff + d];
            }
          }
        }
      }

      const attnOut = linearForward(ctx, lp.wo, lp.bo, T, D, D);
      const res1 = new Float64Array(T * D);
      for (let i = 0; i < T * D; i += 1) res1[i] = xIn[i] + attnOut[i];

      const ln2 = layerNormForward(res1, lp.ln2G, lp.ln2B, T, D);
      const ffnPre = linearForward(ln2.out, lp.w1, lp.b1, T, D, M);
      const ffnAct = activateForward(ffnPre, activation);
      const ffnOut = linearForward(ffnAct, lp.w2, lp.b2, T, M, D);

      const xNext = new Float64Array(T * D);
      for (let i = 0; i < T * D; i += 1) xNext[i] = res1[i] + ffnOut[i];

      if (!prior) layerCaches.push({
        xIn,
        ln1,
        q,
        k,
        v,
        probs,
        ctx,
        attnOut,
        res1,
        ln2,
        ffnPre,
        ffnAct,
        ffnOut,
      });
      x = xNext;
    }

    const lnfCache = layerNormForward(x, this.lnfG, this.lnfB, T, D);
    const logits = linearForward(lnfCache.out, this.lmHead, this.lmBias, T, D, V);
    return { T, logits, layerCaches, lnfCache };
  }

  forward(inputIds: number[]): Float64Array {
    return this.forwardWithCache(inputIds).logits;
  }

  computeLossAndBackward(
    inputIds: number[],
    targetIds: number[],
    lossScale = 1,
  ): number {
    const { nEmbd: D, nHead: H, ffnMult, vocabSize: V, activation } = this.config;
    const M = D * ffnMult;
    const Dh = D / H;
    const scale = 1 / Math.sqrt(Dh);
    const { T, logits, layerCaches, lnfCache } = this.forwardWithCache(inputIds);

    let totalLoss = 0;
    const dLogits = new Float64Array(T * V);
    const coeff = lossScale / T;

    for (let t = 0; t < T; t += 1) {
      const off = t * V;
      const target = targetIds[t];
      const probs = softmaxArray(logits, off, V);
      const pTarget = Math.max(probs[target], 1e-12);
      totalLoss -= Math.log(pTarget);
      for (let v = 0; v < V; v += 1) {
        dLogits[off + v] = (probs[v] - (v === target ? 1 : 0)) * coeff;
      }
    }

    const dLnfOut = new Float64Array(T * D);
    linearBackward(
      dLogits,
      lnfCache.out,
      this.lmHead,
      dLnfOut,
      this.getGrad('lmHead'),
      this.getGrad('lmBias'),
      T,
      D,
      V,
    );

    let dX = new Float64Array(T * D);
    layerNormBackward(
      dLnfOut,
      lnfCache,
      this.lnfG,
      dX,
      this.getGrad('lnfG'),
      this.getGrad('lnfB'),
      T,
      D,
    );

    for (let l = this.layers.length - 1; l >= 0; l -= 1) {
      const lp = this.layers[l];
      const lc = layerCaches[l];

      const dFfnAct = new Float64Array(T * M);
      linearBackward(
        dX,
        lc.ffnAct,
        lp.w2,
        dFfnAct,
        this.getGrad(`l${l}.w2`),
        this.getGrad(`l${l}.b2`),
        T,
        M,
        D,
      );

      const dFfnPre = activateBackward(dFfnAct, lc.ffnPre, activation);
      const dLn2Out = new Float64Array(T * D);
      linearBackward(
        dFfnPre,
        lc.ln2.out,
        lp.w1,
        dLn2Out,
        this.getGrad(`l${l}.w1`),
        this.getGrad(`l${l}.b1`),
        T,
        D,
        M,
      );

      const dRes1 = new Float64Array(dX); // residual connection
      layerNormBackward(
        dLn2Out,
        lc.ln2,
        lp.ln2G,
        dRes1,
        this.getGrad(`l${l}.ln2G`),
        this.getGrad(`l${l}.ln2B`),
        T,
        D,
      );

      const dCtx = new Float64Array(T * D);
      linearBackward(
        dRes1,
        lc.ctx,
        lp.wo,
        dCtx,
        this.getGrad(`l${l}.wo`),
        this.getGrad(`l${l}.bo`),
        T,
        D,
        D,
      );

      const dQ = new Float64Array(T * D);
      const dK = new Float64Array(T * D);
      const dV = new Float64Array(T * D);

      for (let h = 0; h < H; h += 1) {
        const hdOff = h * Dh;
        const pHeadOff = h * T * T;
        for (let i = 0; i < T; i += 1) {
          const cOff = i * D + hdOff;
          const pRowOff = pHeadOff + i * T;
          const dProbs = new Float64Array(i + 1);
          let dotPdP = 0;

          for (let j = 0; j <= i; j += 1) {
            const vOff = j * D + hdOff;
            const p = lc.probs[pRowOff + j];
            let dp = 0;
            for (let d = 0; d < Dh; d += 1) {
              dp += dCtx[cOff + d] * lc.v[vOff + d];
              dV[vOff + d] += p * dCtx[cOff + d];
            }
            dProbs[j] = dp;
            dotPdP += p * dp;
          }

          const qOff = i * D + hdOff;
          for (let j = 0; j <= i; j += 1) {
            const p = lc.probs[pRowOff + j];
            const dScore = p * (dProbs[j] - dotPdP) * scale;
            const kOff = j * D + hdOff;
            for (let d = 0; d < Dh; d += 1) {
              dQ[qOff + d] += dScore * lc.k[kOff + d];
              dK[kOff + d] += dScore * lc.q[qOff + d];
            }
          }
        }
      }

      const dLn1Out = new Float64Array(T * D);
      linearBackward(dQ, lc.ln1.out, lp.wq, dLn1Out, this.getGrad(`l${l}.wq`), this.getGrad(`l${l}.bq`), T, D, D);
      linearBackward(dK, lc.ln1.out, lp.wk, dLn1Out, this.getGrad(`l${l}.wk`), this.getGrad(`l${l}.bk`), T, D, D);
      linearBackward(dV, lc.ln1.out, lp.wv, dLn1Out, this.getGrad(`l${l}.wv`), this.getGrad(`l${l}.bv`), T, D, D);

      const dXIn = new Float64Array(dRes1); // residual connection
      layerNormBackward(
        dLn1Out,
        lc.ln1,
        lp.ln1G,
        dXIn,
        this.getGrad(`l${l}.ln1G`),
        this.getGrad(`l${l}.ln1B`),
        T,
        D,
      );
      dX = dXIn;
    }

    const dTok = this.getGrad('tokEmb');
    const dPos = this.getGrad('posEmb');
    for (let t = 0; t < T; t += 1) {
      const tokOff = inputIds[t] * D;
      const posOff = t * D;
      for (let d = 0; d < D; d += 1) {
        const g = dX[posOff + d];
        dTok[tokOff + d] += g;
        dPos[posOff + d] += g;
      }
    }

    return totalLoss / T;
  }

  evaluateLoss(tokenIds: number[], maxSamples = 6, rngSeed = 1337): number {
    const B = this.config.blockSize;
    if (tokenIds.length <= 2) return 0;
    const T = Math.min(B, tokenIds.length - 1);
    const maxStart = Math.max(0, tokenIds.length - T - 1);
    const rng = createSeededRng(rngSeed);
    const n = maxStart === 0 ? 1 : maxSamples;
    let sum = 0;

    for (let s = 0; s < n; s += 1) {
      const start = maxStart === 0 ? 0 : Math.floor(rng() * (maxStart + 1));
      const inp = tokenIds.slice(start, start + T);
      const tgt = tokenIds.slice(start + 1, start + T + 1);
      const { logits } = this.forwardWithCache(inp);
      const V = this.config.vocabSize;
      let seqLoss = 0;
      for (let t = 0; t < T; t += 1) {
        const probs = softmaxArray(logits, t * V, V);
        seqLoss -= Math.log(Math.max(probs[tgt[t]], 1e-12));
      }
      sum += seqLoss / T;
    }
    return sum / n;
  }

  trainStep(
    trainIds: number[],
    cfg: TrainingConfig,
    rng: () => number,
  ): { loss: number; gradNorm: number; lr: number; tokens: number } {
    const B = this.config.blockSize;
    const T = Math.min(B, Math.max(1, trainIds.length - 1));
    const maxStart = Math.max(0, trainIds.length - T - 1);
    const batchSize = Math.max(1, cfg.batchSize);

    // Chat-only sessions never need optimizer buffers.
    if (!this.mMap.size) {
      for (const entry of this.paramEntries) {
        this.mMap.set(entry.key, new Float64Array(entry.array.length));
        this.vMap.set(entry.key, new Float64Array(entry.array.length));
      }
    }
    this.zeroGrads();
    let batchLoss = 0;
    const invBatch = 1 / batchSize;

    for (let b = 0; b < batchSize; b += 1) {
      const start = maxStart === 0 ? 0 : Math.floor(rng() * (maxStart + 1));
      const inp = trainIds.slice(start, start + T);
      const tgt = trainIds.slice(start + 1, start + T + 1);
      batchLoss += this.computeLossAndBackward(inp, tgt, invBatch) * invBatch;
    }

    // Global L2 gradient norm & clipping
    let normSq = 0;
    for (const entry of this.paramEntries) {
      const g = this.getGrad(entry.key);
      for (let i = 0; i < g.length; i += 1) {
        normSq += g[i] * g[i];
      }
    }
    const gradNorm = Math.sqrt(normSq);
    if (cfg.gradClip > 0 && gradNorm > cfg.gradClip) {
      const clipScale = cfg.gradClip / (gradNorm + 1e-12);
      for (const entry of this.paramEntries) {
        const g = this.getGrad(entry.key);
        for (let i = 0; i < g.length; i += 1) g[i] *= clipScale;
      }
    }

    const lr = computeLearningRate(this.step, cfg);
    this.step += 1;
    const tokens = batchSize * T;
    this.tokensSeen += tokens;
    this.lastTrainLoss = batchLoss;

    if (cfg.optimizer === 'adamw') {
      const beta1 = 0.9;
      const beta2 = 0.999;
      const eps = 1e-8;
      const bc1 = 1 - Math.pow(beta1, this.step);
      const bc2 = 1 - Math.pow(beta2, this.step);

      for (const entry of this.paramEntries) {
        const p = entry.array;
        const g = this.getGrad(entry.key);
        const m = this.mMap.get(entry.key)!;
        const v = this.vMap.get(entry.key)!;
        const wd = entry.decay ? cfg.weightDecay : 0;

        for (let i = 0; i < p.length; i += 1) {
          const gi = g[i];
          const mi = beta1 * m[i] + (1 - beta1) * gi;
          const vi = beta2 * v[i] + (1 - beta2) * gi * gi;
          m[i] = mi;
          v[i] = vi;
          const mHat = mi / bc1;
          const vHat = vi / bc2;
          if (wd > 0) p[i] -= lr * wd * p[i];
          p[i] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
        }
      }
    } else {
      const momentum = 0.9;
      for (const entry of this.paramEntries) {
        const p = entry.array;
        const g = this.getGrad(entry.key);
        const m = this.mMap.get(entry.key)!;
        const wd = entry.decay ? cfg.weightDecay : 0;

        for (let i = 0; i < p.length; i += 1) {
          const gi = g[i] + (wd > 0 ? wd * p[i] : 0);
          const vi = momentum * m[i] + gi;
          m[i] = vi;
          p[i] -= lr * vi;
        }
      }
    }

    return { loss: batchLoss, gradNorm, lr, tokens };
  }

  inspectAttention(text: string, tokenizer: CharTokenizer): AttentionSnapshot {
    const rawIds = tokenizer.encode(text);
    const ids = rawIds.length > 0 ? rawIds.slice(-this.config.blockSize) : [0];
    const { T, layerCaches } = this.forwardWithCache(ids);
    const H = this.config.nHead;

    const layers: number[][][][] = layerCaches.map((lc) => {
      const heads: number[][][] = [];
      for (let h = 0; h < H; h += 1) {
        const matrix: number[][] = [];
        const hOff = h * T * T;
        for (let i = 0; i < T; i += 1) {
          const row: number[] = [];
          for (let j = 0; j < T; j += 1) {
            row.push(j <= i ? lc.probs[hOff + i * T + j] : 0);
          }
          matrix.push(row);
        }
        heads.push(matrix);
      }
      return heads;
    });

    return {
      tokens: ids.map((id) => tokenizer.chars[id] ?? ''),
      tokenIds: ids,
      layers,
    };
  }

  generate(
    prompt: string,
    tokenizer: CharTokenizer,
    options: { maxNewTokens?: number; temperature?: number; topK?: number; seed?: number; stopToken?: string } = {},
  ): GenerationResult {
    const maxNewTokens = options.maxNewTokens ?? 64;
    const temperature = Math.max(0.05, options.temperature ?? 0.75);
    const topK = Math.max(1, Math.min(tokenizer.vocabSize, options.topK ?? 8));
    const rng = createSeededRng(options.seed ?? Date.now());

    const ids = prompt.length > 0 ? tokenizer.encode(prompt) : [0];
    const generatedIds: number[] = [];
    const steps: GenerationStepInfo[] = [];
    const V = this.config.vocabSize;

    // Reuse past keys and values only within this completion. Once the
    // window slides, learned absolute positions require a fresh prefill.
    const { blockSize, nEmbd } = this.config;
    const prior: DecodeCache = {
      length: 0,
      layers: this.layers.map(() => ({
        key: new Float64Array(blockSize * nEmbd),
        value: new Float64Array(blockSize * nEmbd),
      })),
    };
    for (let s = 0; s < maxNewTokens; s += 1) {
      if (prior.length >= blockSize) prior.length = 0;
      const context = prior.length ? [ids[ids.length - 1]] : ids.slice(-blockSize);
      const { logits } = this.forwardWithCache(context, prior);
      prior.length += context.length;
      const lastOff = (context.length - 1) * V;

      const scaled = new Float64Array(V);
      for (let v = 0; v < V; v += 1) {
        scaled[v] = logits[lastOff + v] / temperature;
      }

      const rawProbs = softmaxArray(scaled, 0, V);
      // Most chat completions need just the best 1–8 tokens. Keep stable
      // tie ordering without allocating and sorting the full vocabulary.
      const ranked: TokenCandidate[] = [];
      for (let v = 0; v < V; v += 1) {
        if (ranked.length === topK && rawProbs[v] <= ranked[topK - 1].probability) continue;
        let at = ranked.length;
        while (at && ranked[at - 1].probability < rawProbs[v]) at--;
        ranked.splice(at, 0, {
          tokenId: v,
          token: tokenizer.chars[v] ?? '',
          logit: logits[lastOff + v],
          probability: rawProbs[v],
        });
        if (ranked.length > topK) ranked.pop();
      }
      const candidates = ranked;
      const sumTop = candidates.reduce((acc, c) => acc + c.probability, 0);
      const normalized = candidates.map((c) => ({
        ...c,
        probability: sumTop > 0 ? c.probability / sumTop : 1 / candidates.length,
      }));

      let r = rng();
      let chosen = normalized[0];
      for (const c of normalized) {
        r -= c.probability;
        if (r <= 0) {
          chosen = c;
          break;
        }
      }

      if (chosen.token === options.stopToken) break;
      ids.push(chosen.tokenId);
      generatedIds.push(chosen.tokenId);
      steps.push({
        tokenId: chosen.tokenId,
        token: chosen.token,
        probability: chosen.probability,
        candidates: normalized.slice(0, Math.min(6, normalized.length)),
      });
    }

    const completion = tokenizer.decode(generatedIds);
    return {
      prompt,
      completion,
      fullText: prompt + completion,
      steps,
    };
  }

  exportWeightStats(): { min: number; max: number; meanAbs: number; std: number; histogram: number[] } {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let sumAbs = 0;
    let sumSq = 0;
    let count = 0;

    const matrices = this.paramEntries.filter(
      (entry) => !entry.key.endsWith('ln1G') && !entry.key.endsWith('ln2G') && entry.key !== 'lnfG',
    );
    const source = matrices.length > 0 ? matrices : this.paramEntries;

    for (const entry of source) {
      const a = entry.array;
      for (let i = 0; i < a.length; i += 1) {
        const v = a[i];
        if (v < min) min = v;
        if (v > max) max = v;
        sum += v;
        sumAbs += Math.abs(v);
        sumSq += v * v;
        count += 1;
      }
    }

    const mean = count > 0 ? sum / count : 0;
    const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0;
    const bins = 24;
    const histogram = new Array<number>(bins).fill(0);
    const range = max - min || 1;
    for (const entry of source) {
      const a = entry.array;
      for (let i = 0; i < a.length; i += 1) {
        const idx = Math.min(bins - 1, Math.max(0, Math.floor(((a[i] - min) / range) * bins)));
        histogram[idx] += 1;
      }
    }

    return {
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : 0,
      meanAbs: count > 0 ? sumAbs / count : 0,
      std: Math.sqrt(variance),
      histogram,
    };
  }

  exportCheckpoint(trainingConfig: TrainingConfig, tokenizer: CharTokenizer): CheckpointData {
    const weights: Record<string, number[]> = {};
    for (const entry of this.paramEntries) {
      weights[entry.key] = Array.from(entry.array, (v) => Number(v.toFixed(6)));
    }
    return {
      format: 'fold-ai-checkpoint-v1',
      createdAt: new Date().toISOString(),
      modelConfig: { ...this.config },
      trainingConfig: { ...trainingConfig },
      tokenizer: tokenizer.toJSON(),
      step: this.step,
      tokensSeen: this.tokensSeen,
      lastTrainLoss: this.lastTrainLoss,
      lastValLoss: this.lastValLoss,
      weights,
    };
  }

  exportWeightsBinary(): Float32Array {
    const out = new Float32Array(this.parameterCount);
    let offset = 0;
    for (const entry of this.paramEntries) {
      const a = entry.array;
      for (let i = 0; i < a.length; i += 1) {
        out[offset + i] = a[i];
      }
      offset += a.length;
    }
    return out;
  }

  loadWeightsBinary(values: Float32Array): void {
    const expected = this.parameterCount;
    if (values.length !== expected) {
      throw new Error(`Binary weight length mismatch: got ${values.length}, expected ${expected}`);
    }
    let offset = 0;
    for (const entry of this.paramEntries) {
      const a = entry.array;
      for (let i = 0; i < a.length; i += 1) {
        a[i] = values[offset + i];
      }
      offset += a.length;
    }
  }

  static fromCheckpoint(data: CheckpointData): FoldTransformer {
    const model = new FoldTransformer(data.modelConfig);
    model.step = data.step;
    model.tokensSeen = data.tokensSeen;
    model.lastTrainLoss = data.lastTrainLoss;
    model.lastValLoss = data.lastValLoss;
    for (const entry of model.paramEntries) {
      const saved = data.weights[entry.key];
      if (!saved || saved.length !== entry.array.length) {
        throw new Error(`Checkpoint weight mismatch for ${entry.key}`);
      }
      for (let i = 0; i < entry.array.length; i += 1) {
        entry.array[i] = saved[i];
      }
    }
    return model;
  }
}

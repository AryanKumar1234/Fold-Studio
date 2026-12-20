"""CPU trainer for Studio's pre-norm causal transformer. Run with Python 3.11+ and NumPy 2."""
import os
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import numpy as np
import math, re, time, json, collections, argparse
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SEED = 2026
D, L, H, M, T = 128, 4, 8, 512, 96
rng = np.random.default_rng(SEED)
pattern = re.compile(r'[A-Za-z]+|[0-9]+|.', re.S)

def corpus():
    base, valid, augmented = {}, {}, {}
    for line in (HERE/'lessons.txt').read_text().splitlines():
        if not line or line.startswith('#'): continue
        answer, *questions, reserve = line.split('|')
        assert reserve not in valid
        valid[reserve] = answer
        for q in questions:
            assert q not in base
            base[q] = answer
            for form in ['{}', 'fold {}', '{} please', 'hey fold {}', '{} pls', 'hi {}', 'please {}', 'hey {}', 'ok {}', 'fold {} please']:
                key = form.format(q)
                assert key not in augmented or augmented[key] == answer, key
                augmented[key] = answer
    assert not valid.keys() & augmented.keys(), valid.keys() & augmented.keys()
    vocab = list('\n\t' + ''.join(map(chr, range(32,127))))
    freq = collections.Counter(pattern.findall(' '.join([*base, *base.values()])))
    vocab += [w for w,_ in freq.most_common() if len(w)>1][:975-len(vocab)]
    ids = {w:i for i,w in enumerate(vocab)}
    def encode(text):
        out = []
        for w in pattern.findall(text):
            if w in ids: out.append(ids[w])
            else: out.extend(ids[c] for c in w)
        return out
    def prep(pairs):
        examples = []
        for q,a in pairs.items():
            p = encode('Q: '+q+'\nA: ')
            seq = p + encode(a+'\n')
            assert len(seq) <= T, (q,len(seq))
            examples.append((seq,len(p)-1))
        return examples
    return vocab,prep(base),prep(augmented),prep(valid),base,valid

def batch(samples):
    # Include the newline as a supervised end of answer. Ignore padding and prompt targets.
    lengths = np.array([len(x)-1 for x,_ in samples])
    n = lengths.max()
    ids = np.zeros((len(samples),n+1),dtype='i')
    for i,(seq,_) in enumerate(samples): ids[i,:len(seq)] = seq
    times = np.arange(n)
    mask = (times >= np.array([cut for _,cut in samples])[:,None]) & (times < lengths[:,None])
    return ids[:,:-1],ids[:,1:][mask],mask

def softmax(x):
    x -= x.max(-1,keepdims=True)
    np.exp(x,out=x)
    x /= x.sum(-1,keepdims=True)
    return x

class Model:
    def __init__(self,V):
        self.w = {}
        def param(name,*shape,init=0.02):
            if len(shape)==2: data = rng.standard_normal(shape,dtype='f')*init
            else: data = np.full(shape,init,dtype='f')
            self.w[name] = data
        def norm(k):
            param(k+'G',D,init=1)
            param(k+'B',D,init=0)
        param('tokEmb',V,D,init=.04)
        param('posEmb',T,D,init=.008)
        for i in range(L):
            k = f'l{i}.'
            norm(k+'ln1')
            for a in 'qkvo':
                param(k+'w'+a,D,D,init=.035 if a!='o' else .015)
                param(k+'b'+a,D,init=0)
            norm(k+'ln2')
            param(k+'w1',D,M,init=.035)
            param(k+'b1',M,init=0)
            param(k+'w2',M,D,init=.012)
            param(k+'b2',D,init=0)
        norm('lnf')
        param('lmHead',D,V,init=.035)
        param('lmBias',V,init=0)
        self.flat = np.concatenate([w.ravel() for w in self.w.values()])
        self.g = {}
        self.grad,self.m,self.v = [np.zeros_like(self.flat) for _ in range(3)]
        self.decay = np.zeros_like(self.flat)
        start = 0
        for k,a in self.w.items():
            sl = slice(start,start+a.size)
            self.w[k] = self.flat[sl].reshape(a.shape)
            self.g[k] = self.grad[sl].reshape(a.shape)
            if a.ndim==2: self.decay[sl]=.01
            start += a.size

    def loss(self,samples,train):
        ids,y,mask = batch(samples)
        B,S = ids.shape
        w,g = self.w,self.g
        def ln(x,k):
            x = x - x.mean(-1,keepdims=True)
            inv = 1/np.sqrt((x*x).mean(-1,keepdims=True)+1e-5)
            z = x*inv
            def backward(d):
                g[k+'G'][:] = (d*z).sum(0)
                g[k+'B'][:] = d.sum(0)
                dz = d*w[k+'G']
                return inv*(dz-dz.mean(-1,keepdims=True)-z*(z*dz).mean(-1,keepdims=True))
            return z*w[k+'G']+w[k+'B'],backward
        def linear(x,key,bias):
            def backward(d):
                g[key][:] = x.T@d
                g[bias][:] = d.sum(0)
                return d@w[key].T
            return x@w[key]+w[bias],backward
        def heads(a): return a.reshape(B,S,H,-1).transpose(0,2,1,3)
        def merge(a): return a.transpose(0,2,1,3).reshape(B*S,D)
        def tr(a): return a.swapaxes(-1,-2)
        scale = 1/math.sqrt(D//H)
        causal = np.triu(np.full((S,S),-1e9,dtype='f'),1)
        def block(x,k):
            u,du = ln(x,k+'ln1')
            (q,dq),(kk,dk),(v,dv) = [linear(u,k+'w'+a,k+'b'+a) for a in 'qkv']
            q,kk,v = heads(q),heads(kk),heads(v)
            p = softmax((q@tr(kk))*scale+causal)
            out,do = linear(merge(p@v),k+'wo',k+'bo')
            r = x+out
            f,df = ln(r,k+'ln2')
            a,da = linear(f,k+'w1',k+'b1')
            t = np.tanh(.7978845608*a*(1+.044715*a*a))
            h,dh = linear(.5*a*(1+t),k+'w2',k+'b2')
            def backward(d):
                dr = d+df(da(dh(d)*(.5*(1+t)+.3989422804*a*(1-t*t)*(1+.134145*a*a))))
                dc = heads(do(dr))
                dp = dc@tr(v)
                ds = p*(dp-(dp*p).sum(-1,keepdims=True))*scale
                return dr + du(dq(merge(ds@kk))+dk(merge(tr(ds)@q))+dv(merge(tr(p)@dc)))
            return r+h,backward
        x = (w['tokEmb'][ids]+w['posEmb'][:S]).reshape(B*S,D)
        back = []
        for i in range(L):
            x,d = block(x,f'l{i}.')
            back.append(d)
        z,dz = ln(x[mask.ravel()],'lnf')
        logits,dl = linear(z,'lmHead','lmBias')
        prob = softmax(logits)
        rows = np.arange(len(y))
        loss = -np.log(prob[rows,y]+1e-30).mean()
        if train:
            prob[rows,y] -= 1
            dx = np.zeros_like(x)
            dx[mask.ravel()] = dz(dl(prob/len(y)))
            for d in reversed(back): dx = d(dx)
            g['tokEmb'].fill(0)
            np.add.at(g['tokEmb'],ids.ravel(),dx)
            g['posEmb'].fill(0)
            g['posEmb'][:S] = dx.reshape(B,S,D).sum(0)
        return float(loss),sum(len(seq)-1 for seq,_ in samples),len(y)

    def update(self,lr,step):
        d = self.grad
        norm = float(np.linalg.norm(d))
        if not math.isfinite(norm): raise ValueError('non-finite gradient')
        d *= 1/max(1,norm)
        self.m *= .9
        self.m += .1*d
        self.v *= .98
        self.v += .02*d*d
        self.flat -= lr*(self.decay*self.flat+self.m/(1-.9**step)/(np.sqrt(self.v/(1-.98**step))+1e-8))
        return norm

def train(steps,bs,out):
    vocab,base,aug,val,questions,held = corpus()
    model = Model(len(vocab))
    name = 'Fold Core 1M'
    config = dict(name=name, slug='fold-core-1m',vocabSize=len(vocab), blockSize=T,nLayers=L,nHead=H,nEmbd=D,ffnMult=M//D,activation='gelu',seed=SEED)
    opts = dict(optimizer='adamw',learningRate=.0016,weightDecay=.01,gradClip=1,batchSize=bs,warmupSteps=65,maxSteps=steps,lrSchedule='cosine',evalInterval=100,sampleInterval=100)
    print('parameters',model.flat.size,'vocab',len(vocab),'base',len(base),'augmented',len(aug),'held out',len(val),'lengths',np.percentile([len(s) for s,_ in aug],[0,50,100]),flush=True)
    out.mkdir(parents=True,exist_ok=True)
    (out/'examples.json').write_text(json.dumps(questions,indent=2)+'\n')
    (out/'held.json').write_text(json.dumps(held,indent=2)+'\n')
    history,losses = [],[]
    t0 = time.monotonic()
    seen = supervised = 0
    for step in range(1,steps+1):
        lr = .0016 * min(step/65,1)*(.55+.45*math.cos(math.pi*max(0,step-65)/max(1,steps-65)))
        # Mix short unmodified questions with augmented ones.
        samples = [base[i] for i in rng.integers(len(base),size=bs//4)]+[aug[i] for i in rng.integers(len(aug),size=bs-bs//4)]
        start = time.monotonic()
        loss,count,targets = model.loss(samples,True)
        norm = model.update(lr,step)
        elapsed = time.monotonic()-start
        seen += count
        supervised += targets
        losses.append(loss)
        if step%100==0 or step in (1,steps):
            res = [model.loss(val[i:i+bs],False) for i in range(0,len(val),bs)]
            vl = sum(a*c for a,b,c in res)/sum(c for a,b,c in res)
            tl = float(np.mean(losses))
            losses.clear()
            print(f'{step} train {tl:.5f} val {vl:.5f} seen {seen} elapsed {time.monotonic()-t0:.1f}s',flush=True)
            history.append(dict(step=step,trainLoss=tl,valLoss=vl,gradNorm=norm,learningRate=lr,tokensSeen=seen,msPerStep=elapsed*1000))
            meta = dict(presetId='fold-chat',weightsUrl='/models/fold-core-1m.bin',bytes=model.flat.nbytes,parameterCount=model.flat.size,sample='',modelConfig=config,trainingConfig=opts,tokenizer=dict(chars=vocab),step=step,tokensSeen=seen,lastTrainLoss=tl,lastValLoss=vl,history=history,supervisedTokens=supervised,basePrompts=len(base),trainingPool=len(aug),validationPrompts=len(val))
            (out/'meta.json').write_text(json.dumps(meta,indent=2)+'\n')
            model.flat.astype('<f4').tofile(out/'weights.bin')

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--steps',type=int,default=2400)
    ap.add_argument('--batch',type=int,default=16)
    ap.add_argument('--out',type=Path,default=ROOT/'build/core')
    args = ap.parse_args()
    train(args.steps,args.batch,args.out)

import { memo, useEffect, useLayoutEffect, useCallback, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, ArrowUpRight, BookOpen, Brain, Check, ChevronDown, Code2, Copy, Download, ListChecks, Menu, SquarePen, Sparkles, Square, X } from 'lucide-react';
import type { ChatMessage } from '../ml/types';
import './fold.css';

type Pack = {
  installed: boolean; bytes: number; total: number;
  phase: 'idle' | 'download' | 'verify' | 'remove' | 'generating';
  error: string;
};
type Reply = Pack & {event:'state'|'stream'|'answer'|'stopped'|'failed';text?:string};
declare global {
  interface Window {
    FoldQwen?: {postMessage(message: string): void; onmessage: ((msg: MessageEvent<string>) => void) | null};
  }
}

type Props = {
  active: boolean;
  training: boolean;
  menu: () => void;
  assistant: () => void;
  coreName: string;
  checked: boolean;
  temperature: number;
  setTemperature: (temperature: number) => void;
  coreMessages: ChatMessage[];
  coreBusy: boolean;
  coreSend: (text: string) => void;
  clearCore: () => void;
  showTraining: () => void;
};
const native = window.FoldQwen;
const model = 'Qwen Chat 1.5B';
const isAndroid = location.hostname === 'appassets.androidplatform.net' || !!native;
const post = (op: string, turns?: string[]) => native?.postMessage(JSON.stringify({op, turns}));
const packInitial: Pack = {phase:'idle',installed:false,bytes:0,total:1117320736,error:''};
type Starter = readonly [string, typeof Sparkles, string];
const starters: readonly Starter[] = [
  ['Explore an idea', Sparkles, 'Explain '],
  ['Plan a project', ListChecks, 'Help me plan a project to '],
  ['Write some code', Code2, 'Write code for '],
] as const;

const coreStarters: readonly Starter[] = [
  ['How does attention work?', Brain, 'How does attention work?'],
  ['What is Python?', Code2, 'What is Python?'],
  ['Can you run offline?', BookOpen, 'Can you run offline?'],
] as const;

const Turn = memo(function Turn({m, label, previous, edit, copy, copied}: {
  m:ChatMessage; label:string; previous?:string; edit:(text:string)=>void;
  copy:(message:ChatMessage)=>void; copied:string;
}) {
  if (m.role === 'user') return <div className="fold-me">{m.content}</div>;
  return <article className="fold-turn">
    <small><img width="21" height="21" alt="" src="/icon.svg"/>{label}</small>
    <div className={m.error?'fold-error':''}>{m.content}{m.streaming&&<span className="fold-dot" aria-label="Generating"/>}</div>
    {!m.streaming&&<footer>
      <button onClick={()=>copy(m)}>{copied===m.id?<Check size={15}/>:<Copy size={15}/>}{copied===m.id?'Copied':copied?'Long press to copy':'Copy'}</button>
      {previous && <button onClick={()=>edit(previous)}>Edit request</button>}
    </footer>}
  </article>;
});

export function shortContext(history: ChatMessage[], prompt: string) {
  const turns = [prompt];
  let length = prompt.length;
  for (let i = history.length - 1; i >= 1 && turns.length < 13; i -= 2) {
    const user = history[i-1], answer = history[i];
    if (answer.error || answer.streaming || !answer.content) continue;
    length += user.content.length + answer.content.length;
    if (length > 3800) break;
    turns.unshift(user.content, answer.content);
  }
  return turns;
}

export function FoldChat(props: Props) {
  const [pack,setPack] = useState<Pack>(packInitial);
  const [qwen,setQwen] = useState(false);
  const [history,setHistory] = useState<ChatMessage[]>([]);
  const [pending,setPending] = useState(false);
  const [open,setOpen] = useState(false);
  const [confirmRemove,setConfirmRemove] = useState(false);
  const [draft,setDraft] = useState('');
  const [copied,setCopied] = useState('');
  const [intent,setIntent] = useState('Chat');
  const [language,setLanguage] = useState('Web');
  const thread = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const last = useRef<Pack|null>(null);
  const follow = useRef(true);
  const [showLatest,setShowLatest] = useState(false);
  const toLatest = useCallback(() => {
    follow.current = true;
    setShowLatest(false);
    const node = thread.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, []);
  const edit = useCallback((value:string) => {
    setDraft(value);
    editor.current?.focus();
  }, []);
  const messages = qwen ? history : props.coreMessages;
  const busy = qwen ? pending || pack.phase === 'generating' : props.coreBusy;
  const installing = pack.phase === 'download' || pack.phase === 'verify';
  const paused = !pack.installed && pack.bytes > 0;
  const pct = Math.floor(pack.bytes * 100 / pack.total);
  const phaseLabel = pack.phase === 'verify' ? 'Checking SHA-256' : installing ? 'Downloading' : 'Paused';
  const openModels = () => { setConfirmRemove(false); setOpen(true); };
  const useModel = (select: boolean) => {
    setQwen(select); setOpen(false); setIntent('Chat'); follow.current = true;
    try { localStorage.setItem('fold.chat.selected',select?'qwen':'core'); } catch { /* session only */ }
  };

  useEffect(() => {
    if (!native) return;
    native.onmessage = (message) => {
      const next = JSON.parse(message.data) as Reply;
      const first = last.current === null;
      const finished = next.installed && last.current && !last.current.installed;
      last.current = next;
      setPack(next);
      if (!next.installed) setQwen(false);
      if (first && next.installed) {
        try { setQwen(localStorage.getItem('fold.chat.selected') !== 'core'); } catch { setQwen(true); }
      }
      if (finished) useModel(true);
      if (next.event !== 'state') {
        const partial = next.event === 'stream';
        setPending(partial);
        setHistory(prev => prev.map((item,i) => i === prev.length-1 && item.streaming ? {
          ...item, streaming:partial, error:next.event==='failed'||next.event==='stopped',
          content:next.event==='stopped' ? (item.content || 'Stopped.') : next.text || next.error || 'No response.',
        } : item));
      }
    };
    post('status');
    return () => { native.onmessage = null; };
  }, []);

  useEffect(() => {
    if (open && !panel.current?.open) panel.current?.showModal();
    if (!open) panel.current?.close();
  },[open]);

  useEffect(() => {
    const node = thread.current;
    if (!node || !props.active || !follow.current || !messages.length) return;
    const frame = requestAnimationFrame(toLatest);
    return () => cancelAnimationFrame(frame);
  },[messages,qwen,props.active,toLatest]);

  useLayoutEffect(() => {
    const area = editor.current;
    if (!area || !props.active) return;
    area.style.height = 'auto';
    area.style.height = area.scrollHeight + 'px';
  }, [draft,props.active]);

  useEffect(() => {
    if (!thread.current) return;
    const observer = new ResizeObserver(() => {
      if (follow.current && thread.current?.clientHeight && messages.length) toLatest();
    });
    observer.observe(thread.current);
    return () => observer.disconnect();
  }, [toLatest, messages.length]);

  function submit() {
    const text = draft.trim();
    if (busy || !text) return;
    follow.current = true;
    if (!qwen) { props.coreSend(text); setDraft(''); return; }
    if (!pack.installed || pack.phase !== 'idle') return;
    const prompt = intent === 'Chat' ? text : intent === 'Plan' ? 'Plan the following project step by step. '+text :
      'Write a complete '+language+' example. Return the code only. '+text;
    setDraft('');
    const id = String(Date.now());
    setPending(true);
    setHistory([...history, {id:'u'+id,role:'user',content:text}, {id:'a'+id,role:'assistant',content:'',streaming:true}]);
    post('chat',shortContext(history,prompt));
  }

  const copy = useCallback(async (m: ChatMessage) => {
    try { await navigator.clipboard.writeText(m.content); setCopied(m.id); }
    catch { setCopied('failed'+m.id); }
    setTimeout(()=>setCopied(''),1800);
  }, []);

  return <section className="fold-chat" aria-label="Fold chat">
    <header className="fold-top">
      <button aria-label="Open navigation" className="md:invisible" onClick={props.menu}><Menu size={22}/></button>
      <button className="fold-badge" onClick={openModels} aria-label="Choose or install a model">
        <b>Fold AI <ChevronDown size={15}/></b>
        <small>{qwen ? model : props.coreName} · Offline</small>
      </button>
      <button aria-label="New chat" disabled={busy} onClick={()=>{qwen?setHistory([]):props.clearCore();follow.current=true;setShowLatest(false);setDraft('');setIntent('Chat');}}><SquarePen size={21}/></button>
    </header>
    {props.training && <button className="fold-running" onClick={props.showTraining}><Activity size={16}/>Training in progress<ArrowUpRight size={16}/></button>}
    <div className="fold-thread" ref={thread} aria-live="polite" onScroll={e=>{
      const node=e.currentTarget;
      if (!node.clientHeight || !messages.length) return;
      const near = node.scrollHeight-node.scrollTop-node.clientHeight < 80;
      if (follow.current !== near) { follow.current = near; setShowLatest(!near); }
    }}>
      {messages.length===0 && <div className="fold-welcome">
        <svg className="fold-mark" viewBox="0 0 48 48" width="48" height="48" aria-label="Fold">
          <defs><linearGradient id="clay" x2="1" y2="0.6"><stop stopColor="#ee9769"/><stop offset="1" stopColor="#b64228"/></linearGradient></defs>
          <path fill="url(#clay)" d="M4 4h40L30 19H4z"/><path fill="#ad422b" d="M4 23h25L4 45z"/>
          <path fill="#e48258" d="M4 23h25L4 32z"/>
        </svg>
        <h1>{qwen ? 'What’s on your mind?' : 'What shall we explore?'}</h1>
        <p>{qwen ? 'Ask, plan or code privately on this device.' : props.checked ? 'Try a question from 105 built-in lessons.' : 'Test your model with a prompt.'}</p>
        {(qwen || props.checked) && <div className="fold-starters">
          {(qwen ? starters : coreStarters).map(([label,Icon,prefill],i)=><button key={label} onClick={()=>{
            setIntent(qwen ? ['Chat','Plan','Code'][i] : 'Chat');
            edit(prefill);
          }}><Icon size={19}/>{label}<ArrowUpRight size={16}/></button>)}
        </div>}
      </div>}
      {messages.map((m,i)=><Turn key={m.id} m={m} label={qwen ? 'Fold · Qwen 1.5B' : m.source || props.coreName}
        previous={i===messages.length-1 ? messages[i-1]?.content : undefined} edit={edit} copy={copy}
        copied={copied===m.id || copied==='failed'+m.id ? copied : ''}/>)}
    </div>
    {showLatest && messages.length>0 && <div className="fold-jump"><button aria-label="Jump to latest" onClick={toLatest}><ArrowDown size={18}/></button></div>}
    {native && !pack.installed && <button className="fold-download" onClick={openModels}>
      <Download size={16}/>{installing||paused ? phaseLabel+' · '+pct+'%' : 'Install Qwen Chat 1.5B · 1.12 GB'}
      <ArrowUpRight size={15}/>
      {(installing||paused) && <progress value={pack.bytes} max={pack.total}/>}
    </button>}
    {!native&&isAndroid&&<small className="fold-hint">Qwen needs a 64-bit ARM phone with Android 9+ and an updated WebView.</small>}
    <div className="fold-dock">
      <textarea value={draft} ref={editor} rows={1} maxLength={qwen?3000:2000}
        onChange={e=>setDraft(e.target.value)} placeholder={qwen ? "Ask Fold anything…" : "Message Fold…"} aria-label="Message input"
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();submit();}}}/>
      <footer>
        {qwen&&<select aria-label="Action" value={intent} onChange={e=>setIntent(e.target.value)}>
          <option>Chat</option><option>Plan</option><option>Code</option>
        </select>}
        {qwen && intent==='Code'? <select aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value)}>
          <option>Web</option><option>Kotlin</option><option>Java</option><option>Python</option>
        </select>:<button className="fold-model" onClick={openModels}>{qwen?'Qwen 1.5B':props.coreName} <ChevronDown size={14}/></button>}
        {busy&&qwen ? <button className="fold-send" aria-label="Stop generation" onClick={()=>post('stop')}><Square size={15} fill="currentColor"/></button>:
          <button className="fold-send" disabled={!draft.trim()||busy} aria-label="Send message" onClick={submit}><ArrowUp size={23}/></button>}
      </footer>
    </div>
    <dialog className="fold-panel" ref={panel} onClose={()=>setOpen(false)} onClick={e=>{
        if (e.target!==e.currentTarget) return;
        const b=e.currentTarget.getBoundingClientRect();
        if(e.clientY<b.top||e.clientX<b.left||e.clientX>b.right||e.clientY>b.bottom) setOpen(false);
      }} aria-label="Models">
      <header><h2>Models</h2><button onClick={()=>setOpen(false)} aria-label="Close models"><X size={21}/></button></header>
      <article data-selected={!qwen}>
        <button className="fold-choice" disabled={pending} onClick={()=>useModel(false)}>{props.coreName}{!qwen&&<Check size={18}/>}</button>
        <p>Built in · Train and inspect this model in Studio.</p>
        <label>Temperature <input type="range" min={0.1} max={1.50} step={0.05} id="chat-temp"
          value={props.temperature} onChange={e=>props.setTemperature(Number(e.target.value))}/>{props.temperature.toFixed(2)}</label>
        <button className="fold-link" onClick={()=>{setOpen(false);props.showTraining();}}>Open Training</button>
      </article>
      <article data-selected={qwen}>
        <button className="fold-choice" disabled={!pack.installed||pending} onClick={()=>useModel(true)}>{model}{qwen&&<Check size={18}/>}</button>
        <p>Qwen2.5 Instruct · 4-bit · 1.12 GB</p>
        <p>{native?'Download once from Fold-Studio on GitHub. Chat, plan and write code offline. This model is separate from Studio training.':'Install from the Android app on a 64-bit ARM phone running Android 9 or newer.'}</p>
        {native&&<>
          {pack.error&&<p className="fold-error" role="alert">{pack.error}</p>}
          {(installing||paused)&&<>
            <progress value={pack.bytes} max={pack.total}/>
            <p role="status">{phaseLabel} · {pct}% · {(pack.bytes/1e6).toFixed(1)} / 1,117.3 MB</p>
          </>}
          {installing ? <button className="fold-cta" onClick={()=>post('stop')}>Pause</button>
            : !pack.installed ? <button className="fold-cta" disabled={pack.phase!=='idle'} onClick={()=>post('install')}>{paused?'Resume download':'Install Qwen'}</button> :
            <button className="fold-cta" disabled={pending} onClick={()=>useModel(true)}>{qwen?'Continue chatting':'Use Qwen'}</button>}
          {(pack.installed||paused)&& !installing&&<button className="fold-link" disabled={pack.phase!=='idle'||pending}
            onClick={()=>{ if(confirmRemove){post('remove');setConfirmRemove(false);}else setConfirmRemove(true);}}>
            {confirmRemove?'Confirm removal from this phone':pack.installed?'Remove model':'Discard partial download'}
          </button>}
          {installing&&<p>Keep Studio open. You can resume a partial download later.</p>}
        </>}
      </article>
      {!isAndroid&&<button className="fold-link" onClick={()=>{setOpen(false);props.assistant();}}>Open online Fold Assistant</button>}
    </dialog>
  </section>;
}

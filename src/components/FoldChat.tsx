import { type Dispatch, type SetStateAction, memo, useEffect, useLayoutEffect, useCallback, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, Activity, ArrowDown, ArrowUp, ArrowUpRight, BookOpen, Brain, Check, ChevronDown, Code2, Copy, Download, Globe, History, Search, Wifi, ListChecks, Menu, SquarePen, Trash2, Sparkles, Square, X } from 'lucide-react';
import type { ChatMessage } from '../ml/types';
import { planTurn, description } from '../chat/context';
import { internetSettings, replyToLive, searchQuestion, stopSearch } from '../chat/google';
import { FoldReply } from './FoldReply';
import './fold.css';

import { chats, useMessages, variants, type Variant } from '../chat/conversations';
const size = (id: Variant) => id === '15' ? '1.5B' : id+'B';
const nameOf = (id: Variant) => 'Fold Chat '+size(id);
const family = (id: Variant) => id === '2' || id === '4' ? 'General' : 'Instruct';
const gb = (bytes:number) => (bytes/1e9).toFixed(2)+' GB';
type Pack = {installed:boolean; bytes:number; total:number};
type Catalog = Partial<Record<Variant,Pack>>;
type Job = {
  phase:'idle'|'download'|'verify'|'remove'|'generating';
  id:Variant|'';
  error:string;
};
type Reply = Job & {
  packs?: Catalog;
  event:'state'|'installed'|'removed'|'stream'|'answer'|'stopped'|'failed';
  text?:string;
  limited?:boolean;
};
declare global {
  interface Window {
    FoldModels?: {postMessage(message: string): void; onmessage: ((msg: MessageEvent<string>) => void) | null};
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
  selected:Variant|null;
  setSelected:Dispatch<SetStateAction<Variant|null>>;
  historyPanel:()=>void;
  coreMessages: ChatMessage[];
  coreBusy: boolean;
  coreSend: (text: string) => void;
  clearCore: () => void;
  showTraining: () => void;
};
const native = window.FoldModels;

const isAndroid = location.hostname === 'appassets.androidplatform.net' || !!native;
const post = (op: string, id?:Variant, turns?: string[]) => native?.postMessage(JSON.stringify({op,id,turns}));
const percent = (pack:Pack) => Math.floor(pack.bytes * 100 / pack.total)+'%';
const idle:Job = {phase:'idle',id:'',error:''};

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

const Turn = memo(function Turn({m, label, previous, edit, copy, copied, chatId}: {
  chatId?:string;
  m:ChatMessage; label:string; previous?:string; edit:(text:string)=>void;
  copy:(message:ChatMessage)=>void; copied:string;
}) {
  if (m.role === 'user') return <div className="fold-me">{m.content}</div>;
  return <article className="fold-turn">
    <small><img width="21" height="21" alt="" src="/icon.svg"/>{label}</small>
    {m.subject && m.lookup && m.lookup!=='answered' && <div className="live-query">{description(m.subject)}</div>}
    {m.error ? <div className="fold-error">{m.content}</div> : <FoldReply text={m.content}/>}
    {m.lookup && chatId && <>
      {!!m.sources?.length && <div className="live-sources">
        {m.sources.map(s=><a href={s.href} key={s.href} referrerPolicy="no-referrer" rel="noopener noreferrer" target="_blank">
          <ExternalLink size={14} aria-hidden/>{s.label}
        </a>)}
      </div>}
      <div className={'live-actions '+m.lookup}>
        {m.lookup==='searching' ? <button onClick={()=>stopSearch(chatId,m.id)}><Square size={14}/>Stop search</button> :
          <button onClick={()=>searchQuestion(chatId,m.id)}>
            {m.lookup==='answered'?<RefreshCw size={14}/>:<Search size={16}/>}
            {m.lookup==='answered'?'Refresh':m.lookup==='manual'?'Search online':'Try again'}
          </button>}
        {m.checkedAt && <time dateTime={new Date(m.checkedAt).toISOString()}>
          Checked {new Date(m.checkedAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
        </time>}
        {m.lookup==='offline' && window.FoldSearch &&
          <button onClick={internetSettings}><Wifi size={16}/>Internet settings</button>}
      </div>
    </>}
    {m.streaming && <span className="fold-dot" aria-label="Generating"/>}
    {m.interrupted && m.content !== 'Response interrupted.' && <p className="fold-limit" role="status">Response interrupted.</p>}
    {m.limited && <p className="fold-limit" role="status">Response limit reached. Ask Fold to continue from the last line.</p>}
    {!m.streaming && m.lookup!=='searching' && <footer>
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
    if (answer.error || answer.streaming || answer.lookup || answer.subject || answer.deviceClock || !answer.content) continue;
    length += user.content.length + answer.content.length;
    if (length > 3800) {
      // A long file should not erase all context for a follow-up or continuation.
      if (turns.length === 1 && prompt.length < 2600) {
        const task = user.content.slice(0,400);
        const room = 3700 - prompt.length - task.length;
        turns.unshift(task,answer.content.length > room ?
          answer.content.slice(0,180)+'\n[… earlier lines omitted …]\n'+answer.content.slice(180-room) :
          answer.content);
      }
      break;
    }
    turns.unshift(user.content, answer.content);
  }
  return turns;
}

export function FoldChat(props: Props) {
  const [packs,setPacks] = useState<Catalog>({});
  const [job,setJob] = useState<Job>(idle);
  const {selected,setSelected} = props;
  const current = selected ?? 'core';
  const history = useMessages(current);
  const conversation = chats.active(current);
  const usingPack = selected !== null;
  const model = selected ? nameOf(selected) : props.coreName;
  const [pending,setPending] = useState(false);
  const [open,setOpen] = useState(false);
  const [confirmRemove,setConfirmRemove] = useState<Variant|null>(null);
  const draftKey = conversation?.id ?? 'new-'+current;
  const [drafts,setDrafts] = useState<Record<string,string>>({});
  const draft = drafts[draftKey]??'';
  const setDraft = useCallback((value:string)=>setDrafts(prev=>({...prev,[draftKey]:value})),[draftKey]);
  const [copied,setCopied] = useState('');
  const [autoSearch,setAutoSearch] = useState(()=>{
    try { return localStorage.getItem('fold.search.auto')!=='off'; } catch { return false; }
  });
  const toggleSearch = () => {
    setAutoSearch(!autoSearch);
    try { localStorage.setItem('fold.search.auto',autoSearch?'off':'on'); } catch { /* session only */ }
  };
  const [intent,setIntent] = useState('Chat');
  const [language,setLanguage] = useState('Web');
  const thread = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const firstStatus = useRef(true);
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
  }, [setDraft]);
  const messages = usingPack ? history : props.coreMessages;
  const locked = pending || job.phase !== 'idle';
  const missing = !!selected && !packs[selected]?.installed;
  const busy = usingPack ? locked || missing : props.coreBusy;
  const installing = job.phase === 'download' || job.phase === 'verify';
  const partial = variants.find(id => !packs[id]?.installed && (packs[id]?.bytes ?? 0) > 0);
  const transfer = installing && job.id ? job.id : partial;
  const transferPack = transfer && packs[transfer];
  useLayoutEffect(()=>{
    follow.current=true;
    setShowLatest(false);
  },[draftKey]);
  const openModels = () => { setConfirmRemove(null); setOpen(true); };
  const useModel = useCallback((id:Variant|null) => {
    if (!id) post('release');
    setSelected(id);
    setOpen(false);
    setIntent('Chat');
    setShowLatest(false);
    follow.current = true;
    try { localStorage.setItem('fold.chat.selected',id ?? 'core'); } catch { /* session only */ }
  }, [setSelected]);

  useEffect(() => {
    if (!native) return;
    native.onmessage = message => {
      const next = JSON.parse(message.data) as Reply;
      const {id,event,phase,error} = next;
      if (event !== 'stream') setJob({id,phase,error});
      if (next.packs) {
        setPacks(next.packs);
        if (firstStatus.current) {
          firstStatus.current = false;
          let saved:string|null = null;
          try { saved = localStorage.getItem('fold.chat.selected'); } catch { /* session only */ }
          // v1.4 stored a name for the sole download. Since v1.5, pack IDs are numeric.
          if (saved && saved !== 'core' && !/^\d+$/.test(saved)) {
            saved = '15';
            try { localStorage.setItem('fold.chat.selected',saved); } catch { /* session only */ }
          }
          const chosen = variants.find(key => saved === key && (next.packs?.[key]?.installed || !!chats.active(key)));
          setSelected(chosen ?? (!saved && next.packs['15']?.installed ? '15' : null));
        }
      }
      if (!id) return;
      if (event === 'installed') { useModel(id); return; }
      if (event === 'removed') {
        setSelected(current => current === id ? null : current);
        try { if (localStorage.getItem('fold.chat.selected') === id) localStorage.setItem('fold.chat.selected','core'); }
        catch { /* session only */ }
        return;
      }
      if (event === 'state') return;
      const streaming = event === 'stream';
      setPending(streaming);
      chats.update(id,messages => {
        const item = messages[messages.length-1];
        if (!item?.streaming) return messages;
        const answer = {...item, streaming, limited:next.limited, error:event==='failed'||(event==='stopped' && !item.content),
          content:streaming ? item.content+(next.text ?? '') : event==='stopped' ? (item.content || 'Stopped.') : next.text || error || 'No response.'};
        return [...messages.slice(0,-1),answer];
      });
    };
    post('status');
    return () => { native.onmessage = null; };
  }, [useModel,setSelected]);

  useEffect(() => {
    if (open && !panel.current?.open) panel.current?.showModal();
    if (!open) panel.current?.close();
  },[open]);

  useEffect(() => {
    const node = thread.current;
    if (!node || !props.active || !follow.current || !messages.length) return;
    const frame = requestAnimationFrame(toLatest);
    return () => cancelAnimationFrame(frame);
  },[messages,usingPack,props.active,toLatest]);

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
    const route = (!usingPack || intent==='Chat') ? planTurn(text,history) : null;
    if (route) {
      setDraft('');
      replyToLive(current,text,route,autoSearch);
      return;
    }
    if (!usingPack) { props.coreSend(text); setDraft(''); return; }
    if (!selected || !packs[selected]?.installed || locked) return;
    const prompt = intent === 'Chat' ? text : intent === 'Plan' ? 'Plan the following project step by step. '+text :
      'Write a complete '+language+' example. Return the complete code in one fenced block. '+text;
    setDraft('');
    const id = String(Date.now());
    setPending(true);
    const updated:ChatMessage[] = [...history, {id:'u'+id,role:'user',content:text},
      {id:'a'+id,role:'assistant',content:'',streaming:true}];
    chats.update(selected,()=>updated);
    post('chat',selected,shortContext(history,prompt));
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
        <b><span>{conversation?.title || 'Fold AI'}</span><ChevronDown size={15}/></b>
        <small>{usingPack ? model : props.coreName} · {autoSearch && (!usingPack || intent==='Chat')?'Local + web':'Offline'}</small>
      </button>
      <button aria-label="Chat history" onClick={props.historyPanel}><History size={20}/></button>
      <button aria-label="New chat" disabled={pending || props.coreBusy} onClick={()=>{selected?chats.fresh(selected):props.clearCore();follow.current=true;setShowLatest(false);setDraft('');setIntent('Chat');}}><SquarePen size={21}/></button>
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
        <h1>{usingPack ? 'What’s on your mind?' : 'What shall we explore?'}</h1>
        <p>{usingPack ? 'Ask a question, plan a project or write code.' : props.checked ? 'Try a question from 105 built-in lessons.' : 'Test your model with a prompt.'}</p>
        {(usingPack || props.checked) && <div className="fold-starters">
          {(usingPack ? starters : coreStarters).map(([label,Icon,prefill],i)=><button key={label} onClick={()=>{
            setIntent(usingPack ? ['Chat','Plan','Code'][i] : 'Chat');
            edit(prefill);
          }}><Icon size={19}/>{label}<ArrowUpRight size={16}/></button>)}
        </div>}
      </div>}
      {messages.map((m,i)=><Turn key={m.id} m={m} chatId={conversation?.id} label={m.lookup || m.deviceClock || m.subject ? m.source || 'Fold' : selected ? nameOf(selected) : m.source || props.coreName}
        previous={i===messages.length-1 ? messages[i-1]?.content : undefined} edit={edit} copy={copy}
        copied={copied===m.id || copied==='failed'+m.id ? copied : ''}/>)}
    </div>
    {showLatest && messages.length>0 && <div className="fold-jump"><button aria-label="Jump to latest" onClick={toLatest}><ArrowDown size={18}/></button></div>}
    {missing && <button className="fold-download" onClick={openModels}><Download size={16}/>Install {model} to continue this chat</button>}
    {native && !missing && (transfer || !selected || messages.length===0 || job.error) && <button className="fold-download" onClick={openModels}>
      <Download size={16}/>{transfer && transferPack ?
        'Fold '+size(transfer)+' · '+(job.phase==='verify'?'Verifying':installing?'Downloading':'Paused')+' '+percent(transferPack)
        : job.error ? 'Check model status' : 'Fold models · 1.5B, 2B, 3B, 4B'}
      <ArrowUpRight size={15}/>
      {transferPack && <progress value={transferPack.bytes} max={transferPack.total}/>}
    </button>}
    {!native&&isAndroid&&<small className="fold-hint">Fold downloads require a 64-bit ARM phone with Android 9+ and an updated WebView.</small>}
    <div className="fold-dock">
      <textarea value={draft} ref={editor} rows={1} maxLength={usingPack?3000:2000}
        onChange={e=>setDraft(e.target.value)} placeholder={usingPack ? "Ask Fold anything…" : "Message Fold…"} aria-label="Message input"
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();submit();}}}/>
      <footer>
        {usingPack&&<select aria-label="Action" value={intent} onChange={e=>setIntent(e.target.value)}>
          <option>Chat</option><option>Plan</option><option>Code</option>
        </select>}
        {usingPack && intent==='Code'? <select aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value)}>
          <option>Web</option><option>Kotlin</option><option>Java</option><option>Python</option>
        </select>:<button className="fold-model" onClick={openModels}>{selected?'Fold '+size(selected):props.coreName} <ChevronDown size={14}/></button>}
        {(!usingPack || intent==='Chat') && <button className="live-switch" aria-pressed={autoSearch}
          title="Look up live questions in chat" aria-label="Auto-search online" onClick={toggleSearch}>
          <Globe size={16}/><span>{autoSearch?'Auto':'Off'}</span></button>}
        {selected && (pending || job.phase === 'generating') ? <button className="fold-send" aria-label="Stop generation" onClick={()=>post('stop',selected)}><Square size={15} fill="currentColor"/></button>:
          <button className="fold-send" disabled={!draft.trim()||busy} aria-label="Send message" onClick={submit}><ArrowUp size={23}/></button>}
      </footer>
    </div>
    <dialog className="fold-panel" ref={panel} onClose={()=>setOpen(false)} onClick={e=>{
        if (e.target!==e.currentTarget) return;
        const b=e.currentTarget.getBoundingClientRect();
        if(e.clientY<b.top||e.clientX<b.left||e.clientX>b.right||e.clientY>b.bottom) setOpen(false);
      }} aria-label="Models">
      <header><h2>Models</h2><button onClick={()=>setOpen(false)} aria-label="Close models"><X size={21}/></button></header>
      <label className="live-option">
        <span><b>Auto-search online</b><small>Fold uses this chat’s topic for follow-ups. A lookup shares the question or relevant terms with public sources. Turn this off to search only when you tap.</small></span>
        <input type="checkbox" checked={autoSearch} onChange={toggleSearch} aria-label="Allow automatic online lookups"/>
      </label>
      <article data-selected={!usingPack}>
        <button className="fold-choice" disabled={pending} onClick={()=>useModel(null)}>{props.coreName}{!usingPack&&<Check size={18}/>}</button>
        <p>Built in · Train and inspect this model in Studio.</p>
        <label>Temperature <input type="range" min={0.1} max={1.50} step={0.05} id="chat-temp"
          value={props.temperature} onChange={e=>props.setTemperature(Number(e.target.value))}/>{props.temperature.toFixed(2)}</label>
        <button className="fold-link" onClick={()=>{setOpen(false);props.showTraining();}}>Open Training</button>
      </article>
      <div className="pack-heading">
        <h3>Fold models</h3>
        <span>4-bit · Offline</span>
      </div>
      <p className="pack-info">{native ? 'Download from GitHub. Keep Studio open. Larger models need more memory.' : 'Install on a 64-bit ARM phone running Android 9 or later with a current WebView.'}</p>
      {native && variants.map(id => {
        const pack = packs[id];
        if (!pack) return null;
        const target = job.id === id;
        const working = target && installing;
        const paused = !pack.installed && pack.bytes > 0 && !working;
        const current = selected === id;
        const action = working ? 'Pause' : paused ? 'Resume' : pack.installed ? current ? 'Active' : 'Use' : 'Install';
        const status = working ? job.phase === 'verify' ? 'Verifying' : 'Downloading' : 'Paused';
        return <article key={id} className="pack-row" data-selected={current} aria-label={nameOf(id)}>
          <div className="pack-line">
            <div>
              <strong>Fold {size(id)}</strong>
              <small>{family(id)} · {gb(pack.total)}</small>
            </div>
            {(pack.installed || paused) && <button className="pack-remove" aria-label={'Remove Fold '+size(id)}
              disabled={locked} onClick={()=>setConfirmRemove(id)}><Trash2 size={17}/></button>}
            <button className="pack-action" data-ready={pack.installed} disabled={!working && locked}
              aria-label={action+' Fold '+size(id)} onClick={()=>{
                setConfirmRemove(null);
                if (working) post('stop',id);
                else if (pack.installed) useModel(id);
                else post('install',id);
              }}>{current && <Check size={14}/>}{action}</button>
          </div>
          {id === '3' && <small className="research">Non-commercial research or evaluation only. <a href="https://github.com/AryanKumar1234/Fold-Studio/blob/main/android/app/src/main/assets/FOLD-3B-LICENSE.txt">License</a></small>}
          {(working || paused) && <>
            <progress value={pack.bytes} max={pack.total}/>
            <small role="status">{status} · {percent(pack)} · {(pack.bytes/1e6).toFixed(1)} / {(pack.total/1e6).toFixed(1)} MB</small>
          </>}
          {target && job.error && <p role="alert" className="fold-error">{job.error}</p>}
          {confirmRemove===id && <div className="pack-confirm">
            <span>{pack.installed ? 'Remove Fold '+size(id)+'? Your saved chats will stay on this device.' : 'Discard this partial download?'}</span>
            <button onClick={()=>setConfirmRemove(null)}>Cancel</button>
            <button disabled={locked} onClick={()=>{setConfirmRemove(null);post('remove',id);}}>Remove</button>
          </div>}
        </article>;
      })}
      {!isAndroid&&<button className="fold-link" onClick={()=>{setOpen(false);props.assistant();}}>Open online Fold Assistant</button>}
    </dialog>
  </section>;
}

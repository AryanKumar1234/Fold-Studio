import {useEffect, useRef, useState} from 'react';
import {Archive, ArchiveRestore, ArrowLeft, Check, Copy, Download, Ellipsis, Files, MessageSquare, Pencil, Pin, PinOff, Search, Share2, SquarePen, Trash2, X} from 'lucide-react';
import {modelLabel, transcript, useConversations, type Conversation} from './conversations';
import './history.css';

declare global {
  interface Window { FoldFiles?: {postMessage(message:string):void} }
}

function send(chat:Conversation,action:'save'|'share') {
  const text=transcript(chat);
  const title=chat.title.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,70)||'Fold chat';
  if (window.FoldFiles) {
    window.FoldFiles.postMessage(JSON.stringify({action,title,text}));
    return;
  }
  if (action==='share') return navigator.share({title,text});
  const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=title+'.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

type Props = {close:()=>void; open:(chat:Conversation)=>void; start:()=>void; current?:string};
export function ChatHistory({close,open,start,current}:Props) {
  const chats=useConversations();
  const panel=useRef<HTMLDialogElement>(null);
  const [query,search]=useState('');
  const [archived,archive]=useState(false);
  const [active,choose]=useState('');
  const [mode,setMode]=useState<'menu'|'rename'|'delete'>('menu');
  const [name,rename]=useState('');
  const [status,notify]=useState('');
  const target=chats.get(active);
  const busy=chats.all().some(chat=>chat.messages.at(-1)?.streaming);
  const needle=query.toLowerCase().trim();
  const matches=chats.all().filter(chat=>chat.archived===archived &&
    (!needle || chat.title.toLowerCase().includes(needle) || modelLabel(chat.model).toLowerCase().includes(needle) ||
      chat.messages.some(m=>m.content.toLowerCase().includes(needle))))
    .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updated-a.updated);
  useEffect(()=>{panel.current?.showModal();},[]);
  const list = () => {choose('');setMode('menu');notify('');};
  const back = () => {if (mode==='menu') list(); else setMode('menu');};
  const exportChat = async (action:'copy'|'save'|'share') => {
    if (!target) return;
    try {
      if (action==='copy') { await navigator.clipboard.writeText(transcript(target)); notify('Chat copied'); }
      else await send(target,action);
    } catch (err) {
      if ((err as Error).name!=='AbortError') notify('Could not export this chat. Try Copy chat.');
    }
  };
  return <dialog className="chat-history" aria-label="Chat history" ref={panel}
    onClose={close} onCancel={e=>{if (target) { e.preventDefault(); back(); }}}
    onClick={e=>{
      if (e.target===e.currentTarget && e.clientY<e.currentTarget.getBoundingClientRect().top) close();
    }}>
    <header>
      {target && <button aria-label="Back to chats" onClick={back}><ArrowLeft size={21}/></button>}
      <h2>{!target?'Chat history':mode==='rename'?'Rename chat':mode==='delete'?'Delete chat?':'Chat options'}</h2>
      <button aria-label="Close chat history" onClick={close}><X size={21}/></button>
    </header>
    {target ? <div className="history-details">
      {mode==='rename' ? <form onSubmit={e=>{
        e.preventDefault();
        if (!name.trim()) return;
        chats.edit(target.id,{title:name.trim()});list();
      }}>
        <label>Chat name<input autoFocus maxLength={100} value={name} onChange={e=>rename(e.target.value)}/></label>
        <footer><button type="button" onClick={back}>Cancel</button><button className="history-primary" disabled={!name.trim()}>Save name</button></footer>
      </form> : <>
        <strong>{target.title}</strong>
        <small>{modelLabel(target.model)} · {target.messages.length} messages</small>
        {mode==='delete' ? <>
          <p>This permanently deletes this conversation from this device.</p>
          <footer><button onClick={back}>Cancel</button><button className="history-danger" onClick={()=>{chats.remove(target.id);list();}}>Delete permanently</button></footer>
        </> : <div className="history-actions">
          {!target.archived && <button onClick={()=>{chats.edit(active,{pinned:!target.pinned});list();}}>
            {target.pinned?<PinOff/>:<Pin/>}{target.pinned?'Unpin':'Pin'}</button>}
          <button onClick={()=>{rename(target.title);setMode('rename');}}><Pencil/>Rename</button>
          <button onClick={()=>{open(chats.duplicate(target));}}><Files/>Duplicate</button>
          <button onClick={()=>void exportChat('copy')}><Copy/>Copy chat</button>
          <button onClick={()=>void exportChat('save')}><Download/>Export Markdown</button>
          {(window.FoldFiles || typeof navigator.share==='function') && <button onClick={()=>void exportChat('share')}><Share2/>Share</button>}
          <button onClick={()=>{chats.edit(active,{archived:!target.archived});list();}}>
            {target.archived?<ArchiveRestore/>:<Archive/>}{target.archived?'Restore':'Archive'}</button>
          <button className="history-remove" onClick={()=>setMode('delete')}><Trash2/>Delete</button>
        </div>}
        {status && <p role="status">{status}</p>}
      </>}
    </div> : <>
      <div className="history-tools">
        <label><Search size={18}/><input type="search" aria-label="Search chats" placeholder="Search titles and messages" value={query} onChange={e=>search(e.target.value)}/></label>
        <div>
          <button aria-pressed={!archived} onClick={()=>archive(false)}>Chats</button>
          <button aria-pressed={archived} onClick={()=>archive(true)}>Archived</button>
          <button disabled={busy} onClick={start}><SquarePen size={16}/>New chat</button>
        </div>
      </div>
      {busy && <small>Wait for the reply to finish before switching chats.</small>}
      <div className="history-list">
        {!matches.length && <div className="history-empty"><MessageSquare size={30}/>
          <h3>{needle?'No matching chats':archived?'No archived chats':'Your chats will appear here'}</h3>
          <p>{needle?'Try a different word or check the other tab.':'Conversations are saved on this device.'}</p>
        </div>}
        {matches.map((chat,i)=><div key={chat.id}>
          {(i===0 || matches[i-1].pinned!==chat.pinned) && <h3>{chat.pinned?'Pinned':archived?'Archived':'Recent'}</h3>}
          <div className="history-row" data-current={current===chat.id}>
            <button disabled={busy} aria-label={'Open '+chat.title} onClick={()=>open(chat)}>
              <strong>{chat.pinned&&<Pin size={14}/>}{chat.title}</strong>
              <small>{modelLabel(chat.model)} · {new Date(chat.updated).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}</small>
            </button>
            <button aria-label={'Options for '+chat.title} disabled={busy} onClick={()=>choose(chat.id)}><Ellipsis size={21}/></button>
          </div>
        </div>)}
      </div>
      <div className="history-local"><Check size={15}/>{chats.problem?'Storage unavailable':'Saved on this device'}</div>
    </>}
  </dialog>;
}

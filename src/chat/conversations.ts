import {useSyncExternalStore} from 'react';
import {lookupText, type LookupState} from './live';
import type {Answer} from './answers';
import type {ChatMessage} from '../ml/types';

export const variants = ['15','2','3','4'] as const;
export type Variant = typeof variants[number];
export type Model = 'core' | 'assistant' | Variant;
export const modelLabel = (key:Model) => key==='core'?'Fold Core':key==='assistant'?'Fold Assistant':
  'Fold '+(key==='15'?'1.5':key)+'B';

export type Conversation = {
  id:string; model:Model; title:string; updated:number; pinned:boolean; archived:boolean;
  messages:ChatMessage[];
};
const empty:ChatMessage[] = [];
const key = () => Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
const titleOf = (s:string) => s.trim().replace(/\s+/g,' ').slice(0,64) || 'New chat';
const busy = (chat?:Conversation) => !!chat?.messages.at(-1)?.streaming;

export function transcript(chat:Conversation) {
  return ['# '+chat.title,modelLabel(chat.model),...chat.messages.map(message=>
    '## '+(message.role==='user'?'You':message.source||modelLabel(chat.model))+'\n\n'+message.content+
    (message.sources?.length?'\n\n'+message.sources.map(s=>s.label+' · '+s.href).join('\n'):''))].join('\n\n');
}

// IndexedDB keeps conversations apart from the model downloads and the
// WebView's smaller localStorage quota. Write only the changed conversation.
class Conversations {
  private db?: IDBDatabase;
  private rows = new Map<string,Conversation>();
  private current:Partial<Record<Model,string>> = {};
  private listeners = new Set<()=>void>();
  private version = 0;
  private lastWrite = new Map<string,number>();
  private pending = new Set<string>();
  ready = false;
  problem = '';
  subscribe = (fn:()=>void) => { this.listeners.add(fn); return ()=>{this.listeners.delete(fn);}; };
  snapshot = () => this.version;
  private changed() { this.version++; this.listeners.forEach(fn=>fn()); }
  private failure = () => {
    this.ready = true;
    this.problem = 'Chat storage unavailable. Recent changes may be lost. Export important chats before closing.';
    this.changed();
  };
  constructor() {
    try {
      const request = indexedDB.open('fold-studio-chats',1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('threads',{keyPath:'id'});
        request.result.createObjectStore('selection');
      };
      request.onerror = request.onblocked = this.failure;
      request.onsuccess = () => {
        if (this.ready) { request.result.close(); return; }
        const db = request.result;
        db.onversionchange = () => { db.close(); this.failure(); };
        const tx = db.transaction(['threads','selection']);
        const rows = tx.objectStore('threads').getAll();
        const selection = tx.objectStore('selection').get('current');
        tx.onabort = this.failure;
        tx.oncomplete = () => {
          this.db = db;
          this.current = selection.result || {};
          for (const chat of rows.result as Conversation[]) {
            // A process kill during an answer must not leave an endless spinner.
            if (busy(chat)) {
              chat.messages = chat.messages.map(m=>m.streaming ?
                {...m,streaming:false,error:!m.content,interrupted:true,content:m.content||'Response interrupted.'}:m);
              this.pending.add(chat.id);
            }
            // A restored tab has no outstanding request. Never repeat it without a tap.
            if (chat.messages.some(m=>m.lookup==='searching' || m.lookup==='opened' || (m.lookup && m.content.includes('Google')))) {
              chat.messages=chat.messages.map(m=>m.lookup==='searching' ? {...m,lookup:'cancelled',content:lookupText.cancelled}
                : m.lookup==='opened' ? {...m,lookup:'manual',content:lookupText.opened}
                : m.lookup && m.lookup!=='answered' ? {...m,content:lookupText[m.lookup]} : m);
              this.pending.add(chat.id);
            }
            this.rows.set(chat.id,chat);
          }
          this.ready = true;
          this.flush();
          this.changed();
        };
      };
      window.addEventListener('pagehide',this.flush);
      document.addEventListener('visibilitychange',()=>{ if (document.hidden) this.flush(); });
    } catch { this.failure(); }
  }
  private flush = () => {
    if (!this.db || !this.pending.size) return;
    try {
      const tx = this.db.transaction(['threads','selection'],'readwrite');
      const rows = tx.objectStore('threads');
      const ids = [...this.pending];
      for (const id of ids) {
        const chat = this.rows.get(id);
        if (chat) rows.put(chat);
        else rows.delete(id);
      }
      tx.objectStore('selection').put(this.current,'current');
      this.pending.clear();
      tx.onabort = () => { ids.forEach(id=>this.pending.add(id)); this.failure(); };
    } catch { this.failure(); }
  };
  private save(id:string, throttle=false) {
    this.pending.add(id);
    if (!throttle || Date.now()-(this.lastWrite.get(id)??0)>800) {
      this.lastWrite.set(id,Date.now());
      this.flush();
    }
    this.changed();
  }
  all() { return [...this.rows.values()]; }
  get(id:string) { return this.rows.get(id); }
  active(model:Model) { return this.rows.get(this.current[model]??''); }
  messages(model:Model) { return this.active(model)?.messages ?? empty; }
  update(model:Model, apply:(prev:ChatMessage[])=>ChatMessage[]) {
    if (!this.ready) return;
    const old = this.active(model);
    const messages = apply(old?.messages ?? empty);
    if (!messages.length) return;
    const id = old?.id ?? key();
    this.current[model] = id;
    this.rows.set(id,{id,model,title:old?.title ?? titleOf(messages[0].content),messages,
      pinned:old?.pinned??false,archived:false,updated:Date.now()});
    this.save(id,busy(old) && !!messages.at(-1)?.streaming);
  }
  // The search result can arrive after switching chats. Update only the original
  // turn, without changing selection or resurrecting deleted conversations.
  lookupResult(id:string,answerId:string,lookup:LookupState,answer?:Answer) {
    const chat=this.get(id);
    if (!chat || !chat.messages.some(m=>m.id===answerId && m.lookup)) return;
    const messages=chat.messages.map(m=>m.id===answerId ? {...m,lookup,
      content:answer?.content??lookupText[lookup],sources:answer?.sources,
      checkedAt:answer?.sources.length?Date.now():undefined}:m);
    this.rows.set(id,{...chat,messages});
    this.save(id);
  }
  fresh(model:Model) {
    const old = this.active(model);
    if (!old) return;
    if (busy(old)) {
      this.update(model,prev=>prev.map(m=>m.streaming ?
        {...m,streaming:false,interrupted:true,error:!m.content,content:m.content||'Response interrupted.'}:m));
    }
    delete this.current[model];
    this.save(old.id);
  }
  select(chat:Conversation) {
    if (busy(this.active(chat.model))) return false;
    this.current[chat.model]=chat.id;
    this.rows.set(chat.id,{...chat,archived:false});
    this.save(chat.id);
    return true;
  }
  edit(id:string, patch:Partial<Pick<Conversation,'title'|'archived'|'pinned'>>) {
    const chat=this.get(id);
    if (!chat || busy(chat)) return;
    if (patch.archived && this.current[chat.model]===id) delete this.current[chat.model];
    this.rows.set(id,{...chat,...patch});
    this.save(id);
  }
  duplicate(chat:Conversation) {
    const messages=chat.messages.map(m=>m.lookup==='searching' ?
      {...m,lookup:'cancelled' as const,content:lookupText.cancelled}:m);
    const copy={...chat,messages,id:key(),updated:Date.now(),pinned:false,archived:false,title:('Copy of '+chat.title).slice(0,100)};
    this.rows.set(copy.id,copy);
    this.save(copy.id);
    return copy;
  }
  remove(id:string) {
    const chat=this.get(id);
    if (!chat || busy(chat)) return;
    if (this.current[chat.model]===id) delete this.current[chat.model];
    this.rows.delete(id);
    this.save(id);
    this.lastWrite.delete(id);
  }
}

export const chats = new Conversations();
export function useConversations() {
  useSyncExternalStore(chats.subscribe,chats.snapshot);
  return chats;
}
export function useMessages(model:Model) {
  return useSyncExternalStore(chats.subscribe,()=>chats.messages(model));
}

export function useStorage() {
  return useSyncExternalStore(chats.subscribe,()=>chats.ready ? chats.problem : 'Opening saved chats…');
}

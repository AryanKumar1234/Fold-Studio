import {chats, type Model} from './conversations';
import type {TurnRoute} from './context';
import {lookupText, type LookupState} from './live';
import {findAnswer, Offline} from './answers';

declare global {
  interface Window {
    FoldSearch?: { postMessage(body:string):void; onmessage: ((e:MessageEvent<string>)=>void)|null };
  }
}

const bridge=window.FoldSearch;
const requests=new Map<string,(state:string,body?:string)=>void>();
const searches=new Map<string,AbortController>();
const unique=()=>crypto.getRandomValues(new Uint32Array(3)).join('-');

if (bridge) bridge.onmessage=message=>{
  try {
    const {id,state,body}=JSON.parse(message.data);
    requests.get(id)?.(state,body);
  } catch { /* Malformed replies expire with their individual request. */ }
};

export function internetSettings() {
  bridge?.postMessage(JSON.stringify({op:'settings'}));
}

async function read(url:string,signal:AbortSignal):Promise<string> {
  if (signal.aborted) throw new Error('Stopped');
  if (!bridge) {
    if (!navigator.onLine) throw new Offline();
    const result=await fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    if (!result.ok) throw new Error('Source unavailable');
    return result.text();
  }
  return new Promise((resolve,reject)=>{
    const id=unique();
    function finish(state:string,body?:string) {
      requests.delete(id);
      signal.removeEventListener('abort',stop);
      if (state==='ok' && typeof body==='string') resolve(body);
      else reject(state==='offline'?new Offline():new Error('Source unavailable'));
    }
    function stop() {
      finish('cancelled');
      bridge?.postMessage(JSON.stringify({id,op:'cancel'}));
    }
    requests.set(id,finish);
    signal.addEventListener('abort',stop,{once:true});
    try { bridge!.postMessage(JSON.stringify({id,op:'read',url})); }
    catch { finish('failed'); }
  });
}

export function stopSearch(chatId:string,answerId:string) {
  searches.get(chatId+':'+answerId)?.abort();
}

export async function searchQuestion(chatId:string,answerId:string) {
  const chat=chats.get(chatId);
  const index=chat?.messages.findIndex(m=>m.id===answerId)??-1;
  const question=chat?.messages[index-1];
  const key=chatId+':'+answerId;
  if (!chat || !chat.messages[index]?.lookup || question?.role!=='user' || searches.has(key)) return;
  const controller=new AbortController();
  const {signal}=controller;
  searches.set(key,controller);
  let timedOut=false;
  const timer=setTimeout(()=>{ timedOut=true; controller.abort(); },18000);
  chats.lookupResult(chatId,answerId,'searching');
  try {
    const result=await findAnswer(question.content,url=>{
      if (!chats.get(chatId)) controller.abort();
      return read(url,signal);
    },chat.messages[index].subject);
    if (signal.aborted) throw new Error('Stopped');
    chats.lookupResult(chatId,answerId,result?'answered':'empty',result);
  } catch(error) {
    const state=signal.aborted && !timedOut?'cancelled':error instanceof Offline || !navigator.onLine?'offline':'failed';
    chats.lookupResult(chatId,answerId,state);
  } finally {
    clearTimeout(timer);
    searches.delete(key);
  }
}

export function replyToLive(model:Model,text:string,route:NonNullable<TurnRoute>,auto:boolean) {
  const id=unique();
  const answerId='live-'+id;
  const state:LookupState=navigator.onLine?'manual':'offline';
  const reply=route.kind==='clock'?
    {content:route.answer,source:'Device clock',deviceClock:true}:
    route.kind==='ask'?
    {content:route.answer,source:'Fold · Clarification',subject:route.subject}:
    {content:lookupText[state],source:'Fold · Live information',subject:route.subject,lookup:state};
  chats.update(model,prev=>[...prev,{id:'user-'+id,role:'user',content:text},
    {id:answerId,role:'assistant',...reply}]);
  const chat=chats.active(model);
  if (route.kind==='lookup' && route.automatic && auto && chat) void searchQuestion(chat.id,answerId);
}

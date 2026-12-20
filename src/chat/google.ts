import {chats, type Model} from './conversations';
import {lookupText, searchLink, type LiveRoute, type LookupState} from './live';

declare global {
  interface Window {
    FoldSearch?: { postMessage(body:string):void; onmessage: ((e:MessageEvent<string>)=>void)|null };
  }
}

const bridge=window.FoldSearch;
const callbacks=new Map<string,(state:LookupState)=>void>();
let sequence=0;
if (bridge) bridge.onmessage=message=>{
  const {id,state}=JSON.parse(message.data);
  if (state==='offline' || state==='opened' || state==='failed') callbacks.get(id)?.(state);
};

export function internetSettings() {
  bridge?.postMessage(JSON.stringify({op:'settings'}));
}

function launch(query:string,done:(result:LookupState)=>void) {
  // Only a freshly submitted question or an explicit retry can reach this function.
  if (bridge) {
    const id=String(++sequence);
    const timer=setTimeout(()=>callbacks.get(id)?.('failed'),5000);
    callbacks.set(id,state=>{ clearTimeout(timer);callbacks.delete(id);done(state); });
    try { bridge.postMessage(JSON.stringify({id,op:'search',query})); }
    catch { callbacks.get(id)?.('failed'); }
    return;
  }
  if (!navigator.onLine) { done('offline'); return; }
  const link=document.createElement('a');
  link.href=searchLink(query);
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.click();
  done('opened');
}

export function searchQuestion(chatId:string,answerId:string) {
  const chat=chats.get(chatId);
  const index=chat?.messages.findIndex(m=>m.id===answerId)??-1;
  const question=chat?.messages[index-1];
  if (!chat || !chat.messages[index]?.lookup || question?.role!=='user') return;
  launch(question.content,state=>chats.lookupResult(chatId,answerId,state,lookupText[state]));
}

export function replyToLive(model:Model,text:string,route:NonNullable<LiveRoute>,auto:boolean) {
  const id=crypto.getRandomValues(new Uint32Array(3)).join('-');
  const answerId='live-'+id;
  const state:LookupState=navigator.onLine?'manual':'offline';
  const clock=route.kind==='clock';
  // Persist before Android can background the WebView. History restoration never calls launch().
  chats.update(model,prev=>[...prev,{id:'user-'+id,role:'user',content:text},
    {id:answerId,role:'assistant',content:clock?route.answer:lookupText[state],
      source:clock?'Device clock':'Fold · Live information',deviceClock:clock,lookup:clock?undefined:state}]);
  const chat=chats.active(model);
  if (!clock && route.automatic && auto && chat) searchQuestion(chat.id,answerId);
}

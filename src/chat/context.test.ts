import test from 'node:test';
import assert from 'node:assert/strict';
import {planTurn,description,type Subject} from './context.ts';
import {findAnswer,Offline,presidents,profile} from './answers.ts';
import type {ChatMessage} from '../ml/types.ts';

const usa='President of the United States';
const india='Prime Minister of India';
function chat(){
  const log:ChatMessage[]=[];
  const ask=(q:string)=>{
    const turn=planTurn(q,log);
    log.push({role:'user',id:'q'+log.length,content:q},{role:'assistant',id:'r'+log.length,content:'answer',
      ...(turn?.kind==='lookup'?{lookup:'answered' as const,subject:turn.subject}:turn?.kind==='ask'?{subject:turn.subject}:turn?.kind==='clock'?{deviceClock:true}:{})});
    return turn;
  };
  function expect(q:string,expected:string){
    const r=ask(q);
    assert.ok(r?.kind==='lookup' && r.automatic && r.subject,q+' '+JSON.stringify(r));
    assert.equal(description(r.subject),expected,q);
    return r.subject;
  }
  return {log,ask,expect};
}

test('India to USA works in old chats and resolves an actual source without copying messages',async()=>{
  const c=chat();
  const prev=c.expect('Current pm of India',india);
  const answer=await findAnswer('PM',async url=>{
    assert.equal(url,profile);
    return 'Shri Person One was sworn-in as Prime Minister of India.';
  },prev);
  assert.match(answer!.content,/Person One/);
  delete c.log[1].subject; // 1.6.2
  c.log[1].content='Private text that must never be added to a query';
  const task=c.expect('What about usa',usa);
  c.expect('And UK?','Prime Minister of the United Kingdom');
  c.expect('how about Germany','Chancellor of Germany');
  c.expect('Canada?', 'Prime Minister of Canada');
  // Out-of-order refresh uses the original target and a new network response.
  for (const name of ['Example One','Example Two']){
    const urls:string[]=[];
    const result=await findAnswer('What about usa',async url=>{
      urls.push(url);
      return '<div>The 53rd and current president of the United States is <b>'+name+'</b>.</div>';
    },task);
    assert.deepEqual(urls,[presidents]);
    assert.equal(result?.content,'The United States has no prime minister. '+name+' is the current '+usa+'.');
    assert.equal(result?.sources[0].href,presidents);
  }
});
test('Retrying a failed pre-upgrade follow-up recovers its topic only for that same question',()=>{
  const c=chat();
  c.expect('Pm of India',india);
  delete c.log[1].subject;
  c.log.push({role:'user',id:'old',content:'What about usa'},{role:'assistant',id:'failed',source:'Topic check',content:'No lesson'});
  assert.equal(planTurn('what about the UK',c.log)?.kind,'ask');
  c.expect('What about USA?',usa);
});
test('Leadership, details, geographic aliases and role changes',()=>{
  const c=chat();
  c.expect('Who runs India right now?',india);
  c.expect('what abt u.s.a.',usa);
  c.expect('since when','Start of term · '+usa);
  c.expect('how old is he?','Age · '+usa);
  c.expect('which party does he belong to?','Political party · '+usa);
  c.expect('and UK?', 'Prime Minister of the United Kingdom');
  c.expect('भारत के प्रधानमंत्री कौन हैं?',india);
  c.expect('and the president?', 'President of India');
  c.expect('who is cm of Karnataka?', 'Chief Minister of Karnataka');
  c.expect('and Maharashtra', 'Chief Minister of Maharashtra');
  c.expect('India ka pm kaun hai?',india);
  c.expect('USA ka kya',usa);
});
test('Missing slots prompt for clarification without transmitting an ambiguous request',()=>{
  const c=chat();
  assert.equal(c.ask('What about USA?')?.kind,'ask');
  c.expect('the president?',usa);
  assert.equal(c.ask('how is the weather there?')?.kind,'ask');
  c.expect('New York','Weather in New York');
  c.expect('tomorrow?', 'Forecast tomorrow in New York');
  c.expect('How about Mumbai','Forecast tomorrow in Mumbai');
  c.expect('What time is it there?','Time in Mumbai');
  c.expect('London?', 'Time in London');
  assert.equal(c.ask('and in the usa?')?.kind,'ask');
  c.expect('Seattle','Time in Seattle');
  const b=chat();
  assert.equal(b.ask('Who is the prime minister?')?.kind,'ask');
  b.expect('India',india);
});
test('Long-form country names, brief questions and a change to current events',()=>{
  const c=chat();
  c.expect('India PM',india);
  c.expect('How about the United States of America?',usa);
  c.expect('Can you check Canada too?', 'Prime Minister of Canada');
  c.expect('what abt the States',usa);
  c.expect('Which party?', 'Political party · '+usa);
  c.expect('When did he become president?', 'Start of term · '+usa);
  c.expect('Tell me current events in India','Latest news in India');
  c.expect('and USA?', 'Latest news in the United States');
  c.expect('current affairs of India', 'Latest news in India');
  c.expect('And the UK?', 'Latest news in the United Kingdom');
  assert.equal(c.ask('Who will be the next pm of India?')?.kind,'ask');
  c.expect('current officeholder',india);
});
test('Weather, rates, news and city follow-ups send only the intended public terms',async()=>{
  const c=chat();
  c.expect('Bengaluru weather','Weather in Bengaluru');
  const city=c.expect('and Paris?', 'Weather in Paris');
  c.expect('Will it rain tomorrow?', 'Forecast tomorrow in Paris');
  c.expect('50 dollars in rupees','50 USD to INR');
  c.expect('and 200?','200 USD to INR');
  c.expect('in GBP?','200 USD to GBP');
  c.expect('Latest news in India','Latest news in India');
  c.expect('and what about usa', 'Latest news in the United States');
  const calls:string[]=[];
  await findAnswer('and Paris?',async address=>{calls.push(address);return '{"results":[]}';},city);
  assert.equal(calls.length,1);
  assert.equal(new URL(calls[0]).searchParams.get('name'),'Paris');
});
test('No context across threads or unrelated messages. No raw model text interpreted as a topic',()=>{
  const c=chat();
  c.expect('PM of India',india);
  assert.equal(chat().ask('what about USA?')?.kind,'ask');
  assert.equal(c.ask('What is Python?'),null);
  c.log.at(-1)!.content='The current PM of India is Example Name';
  assert.equal(c.ask('what about USA?')?.kind,'ask');
  for(const q of ['How are you today?','What is electric current?', 'Who was the first PM of India?',
    'Who was president of the US in 2016?', 'Write a poem about Canada','Write code for a weather app in London',
    'Write javascript for current time','Give html code','What is a president?', '3 pm', 'When was India founded?',
    'How to build an app', 'What is time complexity?', 'What is the capital of India?', 'Hi','Can you run offline?'])
    assert.equal(planTurn(q,c.log),null,q);
  assert.equal(c.ask('Today’s date')?.kind,'clock');
});
test('Sensitive data, historical roles and offline sources fail safely',async()=>{
  const c=chat();
  const task=c.expect('PM of USA',usa);
  for(const q of ['my latest exam results','latest news for email@example.com','weather in Bengaluru my password is hunter2','PM of India\nconfidential','My current address in India','my current phone number 911234567890']) {
    const r=c.ask(q);
    assert.ok(r?.kind!=='lookup'||!r.automatic,q);
  }
  let count=0;
  await assert.rejects(findAnswer('USA',async()=>{count++;throw new Offline();},task),Offline);
  assert.equal(count,1);
  const misses:string[]=[];
  const stale=await findAnswer('USA',async u=>{misses.push(u);return u===presidents?'Former president of the United States is Last Leader.':'{}';},task);
  assert.equal(stale,undefined);
  assert.equal(new URL(misses[1]).searchParams.get('page'),usa);
});

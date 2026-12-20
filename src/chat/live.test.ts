import {test} from 'node:test';
import assert from 'node:assert/strict';
import {liveRoute, searchLink} from './live.ts';

test('Device clock handles date variants and local midnight, even with no network',()=>{
  const before = new Date(2026,11,20,23,59,59);
  const now = new Date(2026,11,21,0,0,1);
  for (const q of ["Today's date","Today’s date","todays date","Date today?",'What day is it today?',
      'What is the current date?', 'Please tell me the date','aaj ki date kya hai']) {
    assert.deepEqual(liveRoute(q,now),{kind:'clock',answer:'Monday, 21 December 2026'},q);
  }
  assert.deepEqual(liveRoute('date',before),{kind:'clock',answer:'Sunday, 20 December 2026'});
  assert.deepEqual(liveRoute('tomorrow',new Date(2026,11,31)),{kind:'clock',answer:'Friday, 1 January 2027'});
  for (const q of ['Time now','What time is it?','Date and time','current time','what year is it?']) {
    assert.equal(liveRoute(q,now)?.kind,'clock',q);
  }
});

test('Changing facts route to a fresh search independent of the local model',()=>{
  for (const q of ['Current pm of India','Who is the Prime Minister of India?', 'India PM',
    'Who is the CM of Karnataka?', 'who is the current president of the US', 'US president',
    'Tell me the current PM of India', 'Latest Android version','Gold price in Bengaluru today',
    'news in India', 'Bengaluru weather', 'Weather tomorrow?', 'Will it rain?', 'Current USD to INR rate',
    'Live IPL score', 'who won the match yesterday?', 'JEE Main results', 'Time in London',
    'Search Google for India & UK news','आज की खबर']) {
    assert.deepEqual(liveRoute(q),{kind:'lookup',automatic:true},q);
  }
  const question='Latest A&B + #news? भारत';
  const link=new URL(searchLink(question));
  assert.equal(link.origin,'https://www.google.com');
  assert.equal(link.pathname,'/search');
  assert.deepEqual([...link.searchParams.entries()],[['q',question]]);
});

test('Ordinary, historical and coding requests stay in local chat',()=>{
  for (const q of ['Hi','What is Python?', 'How are you today?', 'What is electric current?',
      'Explain current electricity', 'Who was the first PM of India?', 'Who was president of India in 2001?',
      'Give html code','Write JavaScript to show today’s date','Get the current time in Python',
      'What is time complexity?', 'What is the capital of India?', 'Write a weather app',
      'Help me plan my day today', 'What is live streaming?', 'Can you run offline?']) {
    assert.equal(liveRoute(q),null,q);
  }
});

test('Potentially private, pasted or lengthy questions require a tap',()=>{
  for (const q of ['My latest exam results','Latest status of account number 123456',
      'Latest news for alex@example.com','Latest news\nuser notes', 'Latest news '+'x'.repeat(251)]) {
    assert.deepEqual(liveRoute(q),{kind:'lookup',automatic:false},q);
  }
});

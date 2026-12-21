import {test} from 'node:test';
import assert from 'node:assert/strict';
import {liveRoute} from './live.ts';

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
    'When is the next IPL match?', 'Who won yesterday’s cricket match?', 'Who won the match last night?',
    'Search Google for India & UK news','आज की खबर']) {
    assert.deepEqual(liveRoute(q),{kind:'lookup',automatic:true},q);
  }
});

test('Ordinary, historical and coding requests stay in local chat',()=>{
  for (const q of ['Hi','What is Python?', 'How are you today?', 'What is electric current?',
      'Explain current electricity', 'Who was the first PM of India?', 'Who was president of India in 2001?',
      'Give html code','Write JavaScript to show today’s date','Get the current time in Python',
      'What is time complexity?', 'What is the capital of India?', 'Write a weather app',
      'Help me plan my day today', 'What is live streaming?', 'Can you run offline?', 'How to prepare for my next exam?']) {
    assert.equal(liveRoute(q),null,q);
  }
});

test('Potentially private, pasted or lengthy questions require a tap',()=>{
  for (const q of ['My latest exam results','Latest status of account number 123456',
      'Latest news for alex@example.com','Latest news\nuser notes', 'Latest news '+'x'.repeat(251)]) {
    assert.deepEqual(liveRoute(q),{kind:'lookup',automatic:false},q);
  }
});

import {findAnswer, Offline, profile} from './answers.ts';

test('A fresh official profile provides the answer, never a hardcoded name or chat history',async()=>{
  const inputs=['Pm of India','Who is the current Prime Minister of India?', 'Current pm of India', 'India PM', 'Indian PM', 'PM of India now', 'Today PM of India', 'P.M. of India'];
  for (const q of inputs) {
    assert.deepEqual(liveRoute(q),{kind:'lookup',automatic:true},q);
    for(const name of ['Test Example','New Example Person']) {
      const urls:string[]=[];
      const answer=await findAnswer(q,async u=>{
        urls.push(u);
        return '<script>Shri Trap Example was sworn-in as the Prime Minister of India</script><div>Shri <b>'+name+'</b> was sworn-in as India&#8217;s Prime Minister for the third time.</div>';
      });
      assert.equal(answer?.content,name+' is the current Prime Minister of India.');
      assert.equal(answer?.sources[0].href,profile);
      assert.deepEqual(urls,[profile]);
    }
  }
});
test('No connection, stale text and missing records cannot invent a name',async()=>{
  let checks=0;
  await assert.rejects(findAnswer('Pm of India',async()=>{checks++;throw new Offline();}),Offline);
  assert.equal(checks,1);
  const unknown=await findAnswer('Pm of India',async u=>u===profile?'Former Prime Minister Test Oldname':'{}');
  assert.equal(unknown,undefined);
});
test('Use the named city only and report measured units or a dated forecast',async()=>{
  for(const query of ['Weather in Bengaluru','Bengaluru weather','Will it rain in Bengaluru tomorrow?']) {
    const answer=await findAnswer(query,async u=>{
      const url=new URL(u);
      if (url.hostname==='geocoding-api.open-meteo.com') {
        assert.equal(url.searchParams.get('name'),'Bengaluru');
        return JSON.stringify({results:[{name:'Bengaluru',country:'India',latitude:12.97,longitude:77.59}]});
      }
      assert.equal(url.hostname,'api.open-meteo.com');
      assert.equal(url.searchParams.get('latitude'),'12.97');
      return JSON.stringify({current:{temperature_2m:21.5,weather_code:1,time:'2026-12-21T02:00'},
        daily:{time:['2026-12-21','2026-12-22'],temperature_2m_max:[22,29],temperature_2m_min:[15,19],precipitation_probability_max:[5,80]}});
    });
    assert.match(answer!.content,query.startsWith('Will')?/2026-12-22.*19–29°C.*80%/s:/Bengaluru, India · 21.5°C/);
  }
  const noCity=await findAnswer('Weather tomorrow?',async()=>{throw Error('should not send');});
  assert.match(noCity!.content,/Which city/);
});
test('Exchange results include the reference date and reject mismatched rates',async()=>{
  const q='100 USD to INR';
  assert.equal(liveRoute(q)?.kind,'lookup');
  const result=await findAnswer(q,async()=>JSON.stringify([{base:'USD',quote:'INR',rate:87.3,date:'2026-12-19'}]));
  assert.match(result!.content,/8,730 INR.*2026-12-19/s);
  assert.equal(await findAnswer(q,async()=>'[{"base":"EUR","quote":"GBP","rate":1}]'),undefined);
});

// Fixed, hand-written evaluation questions. These examples are not trainer inputs.
// Scores are for intent recognition only, not source accuracy or general QA.
import assert from 'node:assert/strict';
import {predict} from '../../src/chat/intent.ts';

const probes={
  follow:['What about usa','How about the UK now','USA?','and over in Portugal','same question for Nepal','wbt Delhi','What abt the States','and in Bangalore too'],
  local:['Explain current density','Write python code to fetch the weather','Who was the first PM of India?','Make me a weather app','Teach me Indian history','What about time complexity?','how does a clock work','write a news article on trees'],
  office:['Who leads India now','US president today','Who is the PM of the UK','head of government in Germany','chief minister of Kerala','who is currently in charge of Ireland','who governs Nepal today','India ka PM kaun hai'],
  weather:['Forecast in Ahmedabad','temperature now in Paris','How hot is Bengaluru today','Tokyo rain forecast for tonight','chance of rain in Delhi tomorrow','is Mumbai cold now','how hot is Dubai','is it sunny in London today'],
  time:['how late is it in Dubai right now','Time over in Paris','local time at Madrid','what time is it over in Toronto','New York time','date in Dublin right now','what is the current date in Delhi','the time in London pls'],
  news:['Anything happening in India now','Give me top news headlines','news about Indonesia','what is happening in Washington DC today','most recent news on space','any updates from Tokyo','recent headlines from Nepal','current news in Brazil'],
  exchange:['25 USD in INR','convert 30 GBP to CAD','how much is 12 JPY worth in INR','AED to INR','what is the exchange rate for EUR to USD','200 INR in SGD','KRW to INR today','convert 200 USD to INR']
};
let correct=0,total=0;
for(const [label,examples] of Object.entries(probes)) {
  for(const q of examples){
    const {intent}=predict(q);
    if(intent===label) correct++;
    else console.log('Missed',JSON.stringify(q),'expected',label,'predicted',intent);
    total++;
  }
}
console.log('Held-out intent classification',correct,'of',total);
assert.equal(predict('What about usa').intent,'follow');
assert.ok(correct/total>=0.85);

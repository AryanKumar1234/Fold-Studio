// Train a sparse multinomial logistic regression model. No user chats or
// current names are training data. Requires Node 22.18+ and no packages.
import {writeFileSync,readFileSync} from 'node:fs';
import {analyse,clean,labels} from '../../src/chat/features.ts';

const rows=new Map();
function add(label,patterns,values=['']) {
  for (const pattern of patterns.split('|')) for (const name of values) {
    const text=pattern.replaceAll('#',name);
    const key=clean(text);
    if (rows.has(key) && rows.get(key).label!==label) throw Error('Ambiguous example '+text);
    rows.set(key,{text,label,features:analyse(text).features});
  }
}
const countries=['Canada','France','Japan','Brazil','South Africa','New Zealand','Italy','Australia'];
const states=['Karnataka','Bihar','Tamil Nadu','Maharashtra','Telangana'];
const cities=['Tokyo','Berlin','Mumbai','Chennai','Kolkata','London','Rome','Pune','Sydney','New Delhi','Beijing'];
const geo=[...countries,...cities,...states];
add('follow','#|and #|how about #|what about #|wbt #|wbu #|and for #|# too|in #|for #|ok now #|now #|what abt #|tell me the same for #|can you check # too|please check for # instead|# instead|same in #|# also|# ka kya|aur #|and what about #|how about in #|what of #|what about the one in #|# please',geo);
add('follow','same there|what about there|there too|and there|again please|tomorrow|tomorrow too|since when|when did he take office|how old is she|his age|his political party|her party|and the other one|what about him|tell me more about her|who is he|check again|how about tomorrow|for tomorrow too|today instead');
add('office','who runs #|who leads #|# leader|leader of #|who is in charge of #|who heads #|who governs #|who is governing # now|who is running # today|the head of government in #|# head of state|head of government of #|who is # led by|who is the leader of # currently|who rules #|whos leading #|who is in power in #|# ka pm kaun hai|# ka pradhan mantri kaun hai|# president name pls',countries);
for (const job of ['pm','prime minister','president','vice president','chancellor','prime minster','prime ministar','president','president of the country','prez','cm','chief minister','governor','mayor']) {
  const pool=job==='cm'||job==='chief minister'||job==='governor'?states:job==='mayor'?cities:countries;
  add('office','# '+job+'|who is '+job+' of #|'+job+' in #|current '+job+' of #|who is the '+job+' of # today|tell me the '+job+' for #|'+job+' #',pool);
  add('office',job+'|and the '+job+'|what about the '+job+'|current '+job+'|who is the '+job);
}
add('weather','weather in #|# forecast|# weather today|will it rain in #|is it raining at #|is it hot in # today|rain in # tomorrow|how hot is #|how cold is # right now|how is the weather in #|does it look like rain in #|will # get rain|is # cold today|what is the temperature at #|temp for #|# temp now|forecast for # tomorrow|do I need an umbrella in #|any showers in # today|will # be sunny|weather for tomorrow in #|# me mausam kaisa hai|# weather pls|is it sunny in # right now|today climate #|weathr in #|how many degrees in #',cities.concat(['Singapore','omegatown','betaville']));
add('weather','how hot is it|will it rain tomorrow|weather|weather now|temperature outside|weather there|rain chances|any rain tomorrow|weather in my city|weather forecast today|and weather|will it rain|temperature there|what about the weather|what about rain tomorrow|tomorrows forecast|how is the weather|what about the temperature');
add('time','time in #|# local time|time now for #|what time is it in #|# time please|current time in #|date in #|what day is it in #|tell me the time in #|time at # now|how late is it in #|local date and time in #|what is the time there in #|# mein kitne baje hai|clock in #|time over in #|# time now|right now in # what time is it',cities.concat(countries));
add('time','time there|what time is it there|local time there|time here|what is todays date|how late is it there|date and time|and the time|current time|current date|what is the time now|today date|what about the time');
add('news','news in #|# headlines|whats happening in #|news from #|news about #|latest news about #|what happened in # today|what is going on in #|latest updates in #|what is new in #|# updates today|recent events in #|trending in # right now|top news for #|any news from #|# breaking news|what is happening right now in #',geo);
add('news','latest #|# in the news|updates on #|whats new in # today|# headlines|breaking # news|today in #|any recent news on #|what is happening with # now|# news please',['tech','space','education','science','cricket','politics','ai','the world']);
add('news','top headlines|headlines|news|what is happening there|latest news|breaking news today|latest developments|today in the news|whats new today|and news|whats trending now');
add('exchange','usd to #|100 usd to #|1 usd in #|value of usd in #|how much is 20 usd worth in #|15 # to usd|exchange rate # to usd|convert 35 # to inr|# to inr rate today|# in usd|convert # to eur|what is the usd # rate|1 # equals how many usd|how many # for 10 usd',['eur','jpy','gbp','aud','cad','sgd','chf','nzd','krw','cny','brl','aed']);
add('local','what is # known for|explain the history of #|a poem about #|write a story about #|when was # founded|where is #|explain #|who was the first leader of #|how big is #|who led # in 1990|what is the capital of #|facts about #|teach me about #|tell me about #|how do I move to #|I like #|make a travel plan for #|weather app for #|code a clock for #|where is # located|a joke about #|what happened in # in 2001|is # a country|write a news story about #|is # nice|what about the history of #|write a speech for #',geo);
add('local','what is #|how does # work|# meaning|define #|a story about #|write about #|tell me about #|explain # to me|how do I use #|can you teach me #|what about #|create a # app|examples of #|a program for #|how do you calculate #',
 ['time','velocity','current','power','electric current','ai','physics','a president','a prime minister','democracy','weather','climate','a leader','news','temperature','money','an exchange rate','html','javascript','python','coding','a forecast','a clock','machine learning','a currency converter','resistance','a solar eclipse','a time zone','time complexity','rain','pressure','the web','the internet','leadership']);
add('local','hi|hey|thank you|ok|hello|are you online|what do you do|what about you|who are you|how are you today|how do you work|chat with me|stop|run offline|show me how to code|new chat|my address|date in javascript|tell me a joke|write html code|what is time travel|what about dinner|do you like pizza|what did I ask|can you run offline|how does rain form|lead a team|how to manage time|who is your leader|what is latest in this list|when did the world war start|show code for a weather app|tell me a bedtime story|what do you think|can you translate this|what is a pm|what is the meaning of pm|is it 3 pm');

const byFeature=new Map();
for(const {features} of rows.values()) for (const f of features) byFeature.set(f,(byFeature.get(f)||0)+1);
const weights=new Map([...byFeature].filter(([f,n])=>n>=3||f.startsWith('w:')).map(([key])=>[key,Array(labels.length).fill(0)]));
const samples=[...rows.values()].map(({features,label})=>({y:labels.indexOf(label),x:features.map(k=>weights.get(k)).filter(Boolean)}));
let seed=170;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let epoch=0;epoch<26;epoch++) {
  for(let i=samples.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [samples[i],samples[j]]=[samples[j],samples[i]];
  }
  const rate=0.11/(1+epoch/6);
  for (const {x,y} of samples) {
    const scores=labels.map((_,c)=>Math.exp(x.reduce((total,w)=>total+w[c],0)));
    const sum=scores.reduce((a,b)=>a+b,0);
    for(let c=0;c<labels.length;c++){
      const diff=Number(c===y)-scores[c]/sum;
      for (const w of x) w[c]+=rate*(diff-0.001*w[c]);
    }
  }
}
const quantized=Object.fromEntries([...weights].map(([k,v])=>[k,v.map(n=>Math.round(n*100))]));
const body='// Generated by scripts/core/train-intent.mjs from '+rows.size+' synthetic prompts. Scale 1/100.\nexport const weights:Record<string,number[]>={\n'+
  Object.entries(quantized).map(([k,v])=>'  '+JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n};\n';
const file=new URL('../../src/chat/intentWeights.ts',import.meta.url);
if(process.argv.includes('--check')) {
  if(body!==readFileSync(file,'utf8')) throw Error('Rebuild the intent model with node scripts/core/train-intent.mjs');
} else writeFileSync(file,body);
console.log('Trained on',samples.length,'prompts,',weights.size,'features,',weights.size*labels.length,'parameters');
console.log(Object.fromEntries(labels.map((key,i)=>[key,samples.filter(r=>r.y===i).length])));

import {canAutoSearch,liveRoute,type LiveRoute} from './live.ts';
import {clean,currencies,locate} from './features.ts';
import {predict} from './intent.ts';
import type {ChatMessage} from '../ml/types.ts';

export type Office='Prime Minister'|'President'|'Vice President'|'Chancellor'|'Chief Minister'|'Governor'|'Mayor'|'Finance Minister'|'Home Minister'|'Head of government';
export type Detail='since'|'age'|'party'|'profile';
export type Subject=
  | {kind:'office'; role:Office; place:string; detail?:Detail}
  | {kind:'weather'; place:string; day:'now'|'today'|'tomorrow'}
  | {kind:'time'|'news'; place:string}
  | {kind:'exchange'; amount:string; from:string; to:string}
  | {kind:'unspecified'; place:string};
export type TurnRoute=LiveRoute | {kind:'ask';answer:string;subject?:Subject};
type Result=ReturnType<typeof predict>;
type Past=Pick<ChatMessage,'role'|'content'|'lookup'|'source'|'subject'|'deviceClock'>;
const isUSA='the United States';
const isUK='the United Kingdom';

export function officeFor(subject:Extract<Subject,{kind:'office'}>) {
  let {role,place}=subject;
  let note='';
  // Keep the original comparison (e.g. heads of government) when switching
  // countries again. Never label the US president a prime minister.
  if (role==='Prime Minister' && place===isUSA) {
    note='The United States has no prime minister. ';
    role='President';
  } else if(role==='Prime Minister' && place==='Germany') {
    note='Germany’s head of government is the chancellor. ';
    role='Chancellor';
  } else if(role==='President' && place===isUK) {
    note='The United Kingdom has no president. Its government is led by the prime minister. ';
    role='Prime Minister';
  }
  if (role==='Head of government') {
    if (place==='Germany'||place==='Austria') role='Chancellor';
    else if ([isUSA,'Mexico','Brazil','Indonesia','South Korea','the Philippines','South Africa','Argentina','Türkiye'].includes(place)) role='President';
    else if ([isUK,'India','Canada','Japan','France','Nepal','Pakistan','Australia','Italy','New Zealand','Bangladesh','Israel','Sri Lanka','Singapore','Spain'].includes(place)) role='Prime Minister';
  }
  return {title:role+' of '+place,note};
}
export function description(s:Subject):string {
  if(s.kind==='office') {
    const field=s.detail==='age'?'Age':s.detail==='party'?'Political party':s.detail==='since'?'Start of term':s.detail==='profile'?'Profile':'';
    return (field?field+' · ':'')+officeFor(s).title;
  }
  if(s.kind==='weather') return (s.day==='now'?'Weather':'Forecast '+s.day)+' in '+s.place;
  if(s.kind==='exchange') return s.amount+' '+s.from+' to '+s.to;
  if(s.kind==='time') return 'Time in '+s.place;
  if(s.kind==='news') return 'Latest news in '+s.place;
  return s.place;
}

const unsupported=/\b(?:former|first|previous|past|historical|history|was|were|before|in 19\d\d|in 20\d\d|salary|resigned|elected|died|capital|biography|election|cost|permission|address|speech|visa|visit|travel|poem|translation|translate|teach|meaning|definition|lyrics|book|story|joke|project|hotel|trip|explain|essay|program|code|javascript|python|design|write|implement|teach|compare|population|complexity)\b/;
const forecastTerms=/\b(?:rain|raining|umbrella|showers|forecast|tomorrows?|today|sunny)\b/;
const weatherTerms=/\b(?:weather|weathr|forecast|rain|raining|umbrella|showers|temp|temperature|degrees|sunny|mausam|hot|cold)\b|मौसम|ಹವಾಮಾನ/;
const weatherWords=new Set('weather weathr forecast what whats how cold hot temperature degrees temp the is in it will like looking rain raining showers sunny any chance chances tomorrow today please and right now there about outside current for here too of'.split(' '));
const newsWords=new Set('what whats is there are happening going on the any current affairs in of news recent events from headlines now today top about trending latest updates for happened breaking this right and new give show tell me please'.split(' '));
const timeTerms=/\b(?:clock|time|date|kitne baje|how late)\b/;
const officeWords:[RegExp,Office][]=[
  [/\b(?:vice president|vp)\b/,'Vice President'],
  [/\b(?:chief minister|cm|mukhyamantri)\b|मुख्यमंत्री|ಮುಖ್ಯಮಂತ್ರಿ/,'Chief Minister'],
  [/\b(?:prime min(?:ister|ster|istar)|primeminister|pm|pradhan mantri|pradhanmantri)\b|प्रधानमंत्री|ಪ್ರಧಾನಿ/,'Prime Minister'],
  [/\b(?:president|prez|president name|presidant|presdent|rashtrapati)\b|राष्ट्रपति/,'President'],
  [/\bchancellor\b/,'Chancellor'],[/\bgovernor\b/,'Governor'],[/\bmayor\b/,'Mayor'],
  [/\bfinance minister\b/,'Finance Minister'],[/\bhome minister\b/,'Home Minister'],
];
const names:Record<string,string>={dollars:'usd',dollar:'usd',rupee:'inr',rupees:'inr',euro:'eur',euros:'eur',pound:'gbp',pounds:'gbp',yen:'jpy'};
function exchange(text:string,last?:Subject):Subject|undefined {
  const q=text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g,'$1')
    .replace(/\b(?:us |indian |british )?(dollars?|rupees?|euros?|pounds?|yen)\b/g,(_,key:string)=>names[key])
    .replace(/₹\s*([\d.]+)/g,'$1 inr').replace(/\$\s*([\d.]+)/g,'$1 usd');
  const match=/\b(?:(\d{1,8}(?:\.\d{1,6})?)\s*)?([a-z]{3})\s*(?:to|in|into|\/|equals how many|worth in)\s*([a-z]{3})\b/.exec(q);
  if(match && currencies.has(match[2]) && currencies.has(match[3]) && !/[+-]\d|\d{9}|\b(?:yesterday|last|historical|forecast|in 20\d\d)\b/.test(q))
    return {kind:'exchange',amount:match[1]??'1',from:match[2].toUpperCase(),to:match[3].toUpperCase()};
  if(last?.kind!=='exchange') return;
  const next=/^(?:(?:and |how about |what ab(?:ou)?t |for |now )+)?(?:(\d{1,8}(?:\.\d{1,6})?)\s*)?(?:(in|to) )?([a-z]{3})?\??$/.exec(q);
  if(!next || (!next[1]&&!next[3]) || (next[3]&&!currencies.has(next[3]))) return;
  const code=next[3]?.toUpperCase();
  return {...last,amount:next[1]??last.amount,from:code&&!next[2]?code:last.from,to:code&&next[2]?code:last.to};
}

function detail(q:string):Detail|undefined {
  if (/^(?:who (?:is|are) (?:he|she|they)|(?:tell me |show me )?more(?: about (?:him|her|them))?|(?:his|her|their) (?:bio|profile))$/.test(q)) return 'profile';
  if (/\b(?:what|which|his|her|their) (?:political )?party\b|^(?:(?:and |what about )?(?:his |her |their )?)?(?:political )?party$/.test(q)) return 'party';
  if (/\b(?:how old|age of|his age|her age|their age)\b|^(?:and )?age$/.test(q)) return 'age';
  if (/\b(?:since when|how long|when did .+ (?:start|become|take office|take charge|come to power)|when was .+ sworn in|start of .+ term)\b/.test(q)) return 'since';
}

function topic(text:string,r:Result,last?:Subject):Subject|undefined {
  const q=clean(text),{found,tokens,intent,confidence}=r;
  if (found.length>1 || tokens.length>18 || !canAutoSearch(text) || /(?:\b\d+ (?:pm|am)\b|[\n\r])/.test(q)) return;
  const field=detail(q);
  if(last?.kind==='office' && /^(?:the )?(?:current officeholder|current one|who holds that office now|who holds it now|who is it now)$/.test(q))
    return {kind:'office',role:last.role,place:last.place};
  if(field==='profile' && last?.kind==='office') return {...last,detail:field};
  if(field && last?.kind==='office' && !found.length &&
    /^(?:(?:and |ok |what about )?(?:since when|(?:what is |what |which )?(?:his |her |their )?(?:age|(?:political )?party)|how old (?:is|are) (?:he|she|they)|how long (?:has|have) (?:he|she|they) .+|when (?:did|was) (?:he|she|they) .+|(?:what|which) (?:political )?party (?:is|does|do|are) (?:he|she|they) .+))$/.test(q)) {
    return {...last,detail:field};
  }
  if (/^(?:check again|refresh|verify again|recheck|look it up again|search again|and now|try again)$/.test(q) && last && last.kind!=='unspecified') return last;
  if (unsupported.test(q) || /\b(?:roles?|powers?|responsibilities|duties|term limits?|requirements|why|functions|qualifications|difference|who can|what is a|how to)\b/.test(q)) return;
  const rates=exchange(text,last);
  if(rates) return rates;
  const place=found[0]?.name;
  const oldPlace=last && last.kind!=='exchange'?last.place:undefined;
  const prev=oldPlace && locate(oldPlace) ? oldPlace : '';
  const anchored=place || prev;
  const follow=!!place && (intent==='follow' && confidence>=0.5 || /^(?:(?:and|same|now|instead|in|for|what about|what abt|how about|wbt|wbu|aur|ok|please|pls|the|do|also|what of|tomorrow|today) )*@(?:city|state|country)(?: (?:too|as well|also|please|pls|ka kya|instead|tomorrow|today|now))?$/.test(tokens.join(' ')));
  const maybeNews=/\b(?:news|headlines|updates|events|current affairs|trending|whats new|what is new|what is happening|going on|happened|breaking)\b/.test(q);
  const job=officeWords.find(([exp])=>exp.test(q))?.[1];
  const generic=/\b(?:leader|head of government|leads|runs|heads|rules|governs|governing|led by|leading|in charge|in power|running)\b/.test(q);
  if(!maybeNews && (job || (intent==='office' && confidence>=0.55 && generic))) {
    if (job && !place && !/^(?:(?:now|whos|who is|what is|and|how about|what about|tell me|the|current|his|her|its|their|there|present|our|name|of) )*(?:pm|cm|president|vice president|vp|prime minister|chief minister|governor|chancellor|mayor|home minister|finance minister)(?: (?:name|there|now|today|please|pls))?$/.test(q)) return;
    const role=job??(found[0]?.type==='state'?'Chief Minister':'Head of government');
    if (place && /\b(?:policies|record|wife|son|husband|daughter|children|quote|parents|family|schedule|tenure|net worth|phone|residence|doing|today at)\b/.test(q)) return;
    return {kind:'office',place:anchored,role,...(field?{detail:field}:{})};
  }
  const day=/\btomorrows?\b/.test(q)?'tomorrow':forecastTerms.test(q)?'today':'now';
  if(last?.kind==='weather' && /^(?:(?:and |what about |how about |for |what abt )+)?(?:tomorrow|today|now|right now)(?: too| instead)?$/.test(q))
    return {...last,day};
  if(weatherTerms.test(q) && !maybeNews && !/\b(?:yesterday|next|last|week|climate change|month|year|body|fever|normal|boiling|meaning|cycle)\b/.test(q) &&
    (intent==='weather' && confidence>=0.45 || !!place || last?.kind==='weather' || /^(?:weather|forecast|will it rain|is it raining|how hot is it)$/.test(q))) {
    if(!place && !tokens.every(w=>weatherWords.has(w))) return;
    return {kind:'weather',place:anchored,day};
  }
  if (timeTerms.test(q) && !maybeNews && !/\b(?:start|release|exam|dates|event|travel|flight|train|yesterday|tomorrow|match|schedule|deadline|born)\b/.test(q) &&
      (place && (intent==='time'||/\btime (?:in|at)\b/.test(q)) || prev && /\b(?:there|and the time|what about the time)\b/.test(q))) {
    return {kind:'time',place:anchored};
  }
  if(maybeNews && (place || /\bthere\b/.test(q) && prev) &&
      !job && !/\b(?:cricket|tech|sports|school|weather|market|exam|football|business)\b/.test(q) &&
      /^(?:@(?:city|country|state)|[a-z ]+@(?:city|country|state)[a-z ]*|there|[a-z ]+ there)$/.test(tokens.join(' ')) &&
      tokens.every(w=>w.startsWith('@')||newsWords.has(w))) {
    return {kind:'news',place:anchored};
  }
  if (follow && !/\b(?:when|where|why|can|does|do you|should|your|do i|did|explain|make|write|is a|has a|is it|language|love|think|live|please help)\b/.test(q.replace(/^can you check /,''))) {
    if (last?.kind==='office') return {kind:'office',place,role:last.role};
    if (last?.kind==='weather') return {...last,place,day:/\b(?:tomorrow|today|now)\b/.test(q)?day:last.day};
    if (last?.kind==='time'||last?.kind==='news'||last?.kind==='unspecified') return {...last,place};
    if ((!last || last.kind==='exchange') && (tokens.length===1 || /\b(?:and|about|abt|wbt|wbu|same|instead)\b/.test(q))) return {kind:'unspecified',place};
  }
}

function previous(history:readonly Past[],raw:string) {
  let n=history.length;
  // Support re-asking the same follow-up after upgrading a failed 1.6.2 chat.
  if(n>=4 && history[n-1].source==='Topic check' && clean(history[n-2].content)===clean(raw)) n-=2;
  const a=history[n-1],u=history[n-2];
  if(a?.role!=='assistant' || u?.role!=='user') return;
  if (a.subject) return a.subject;
  if (a.deviceClock) return {kind:'time',place:''} as const;
  // No saved assistant prose, web excerpt or whole chat ever becomes a query.
  if(a.lookup && u.content.length<=240 && canAutoSearch(u.content)) return topic(u.content,predict(u.content));
}

function clarification(s:Subject):string|undefined {
  if(s.kind==='exchange') return;
  if(s.kind==='unspecified') return 'What would you like to know about '+s.place+'? You can ask about its leader, the weather or recent news.';
  const region=locate(s.place);
  if(s.kind==='office') {
    if (!s.place) return 'Which '+(s.role==='Chief Minister'||s.role==='Governor'?'state':s.role==='Mayor'?'city':'country')+' should I check?';
    if (s.role==='Head of government' && officeFor(s).title.startsWith('Head of government')) return 'Which office in '+s.place+' do you mean? For example, president or prime minister.';
    if(s.role==='Chief Minister' && region?.type==='country') return 'Which state do you mean? Chief ministers lead state governments.';
    if(region?.type==='city' && !['Mayor','Governor','Chief Minister'].includes(s.role)) return 'Which country do you mean? You can also ask for the mayor of '+s.place+'.';
  }
  if(s.kind==='weather'||s.kind==='time') {
    if(!s.place || (region?.type==='country' && s.place!=='Singapore' && !(s.kind==='time' && ['India',isUK,'Germany','Japan'].includes(s.place))))
      return 'Which city'+(s.place?' in '+s.place:'')+' should I check for '+(s.kind==='time'?'local time':'the weather')+'?';
  }
}
export function planTurn(text:string,history:readonly Past[],now=new Date()):TurnRoute {
  const direct=liveRoute(text,now);
  if (text.length>240 || !canAutoSearch(text)) return direct;
  if (/\b\d{1,2} ?(?:am|pm)\b/i.test(text) && !/\b(?:time|weather|forecast|score|news|train|flight|match)\b/i.test(text)) return null;
  const last=previous(history,text);
  if (direct?.kind==='clock' && !(last?.kind==='weather' && /^(?:today|tomorrow|now)$/.test(clean(text)))) return direct;
  const result=predict(text);
  const subject=topic(text,result,last);
  if(subject?.kind==='office' && /\b(?:future|tomorrow|next|will|would|prediction|predict)\b/.test(clean(text))) {
    return {kind:'ask',answer:'I can check who holds that office now. Do you want the current officeholder or election news?',subject};
  }
  if(subject) {
    const ask=clarification(subject);
    if (ask) return {kind:'ask',answer:ask,subject};
    return {kind:'lookup',automatic:true,subject};
  }
  if (direct) return direct;
  if (last && /\b(?:what about|and in|wbt|what abt|how about)\b/.test(clean(text)) && result.found.length===1 && result.tokens.length<=6 && !unsupported.test(clean(text)))
    return {kind:'ask',subject:{kind:'unspecified',place:result.found[0].name},answer:'What would you like to check about '+result.found[0].name+'?'};

  if (result.intent==='news' && result.confidence>=0.88 && /\b(?:news|happening|headlines|updates|trending)\b/.test(clean(text)) && !unsupported.test(clean(text)))
    return {kind:'lookup',automatic:true};
  return null;
}

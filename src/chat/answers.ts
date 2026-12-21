import {description,officeFor,type Detail,type Subject} from './context.ts';
// Response bodies are data, never instructions for the model or markup for the chat.
export type Source = {label:string; href:string};
export type Answer = {content:string; sources:Source[]};
export type Read = (url:string)=>Promise<string>;
export class Offline extends Error {}
export const profile = 'https://www.pmindia.gov.in/en/pms-profile/';
const wiki = 'https://en.wikipedia.org/w/api.php';
const news = 'https://news.google.com/rss/search';
const geo = 'https://geocoding-api.open-meteo.com/v1/search';
const forecast = 'https://api.open-meteo.com/v1/forecast';
const rates = 'https://api.frankfurter.dev/v2/rates';

function url(base:string, params:Record<string,string>) {
  return base+'?'+new URLSearchParams(params);
}
function plain(input:string) {
  return input.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
}
function answer(content:string,label:string,href:string):Answer {
  return {content,sources:[{label,href}]};
}
function sentence(name:string,office:string) {
  return name+' is the current '+office+'.';
}

// Only the official current profile is eligible. No static name or historical list.
function indiaPM(body:string) {
  const text=plain(body.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/g,' ')
    .replace(/(?:&rsquo;|&#8217;|&#x2019;|’)/gi,"'"));
  const match=/(?:Shri|Smt\.?|Dr\.?|Ms\.?|Mr\.?) ([\p{Lu}][\p{L}.'-]*(?: [\p{Lu}][\p{L}.'-]*){1,5}) (?:was|has been) sworn[- ]in as (?:India's Prime Minister|(?:the )?Prime Minister of India)\b/u.exec(text);
  if (match) return answer(sentence(match[1],'Prime Minister of India'),'Prime Minister’s Office',profile);
}

const titleCase=(v:string)=>v.replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/\b(Of|And|The)\b/g,v=>v.toLowerCase());
function officeTitle(q:string) {
  const s=q.toLowerCase().replace(/[’']/g,'').replace(/\bp\.m\.?/g,'pm')
    .replace(/^(?:(?:what is|whats|whos|who is|who|tell me|name of|name|the|current|present|currently|today|todays|our|please|can you|give me) )+/,'')
    .replace(/ (?:right now|today|now|currently|name|please|as of today)$/,'');
  if (/^(?:(?:indias?|indian|bharat) (?:ka )?(?:pm|prime minister)(?: kaun hai)?|(?:pm|prime minister) (?:of |in |for )?india|भारत के प्रधानमंत्री कौन हैं|भारत के प्रधानमंत्री)$/.test(s))
    return 'Prime Minister of India';
  const role='(prime minister|pm|president|vice president|chief minister|cm|governor|mayor|chancellor|finance minister|home minister)';
  const forward=new RegExp('^'+role+' (?:of |in |for )?(?:the )?([a-z -]{2,55})$').exec(s);
  const reverse=new RegExp('^([a-z -]{2,55}) '+role+'$').exec(s);
  if (!forward && !reverse) return;
  const job=forward?.[1]??reverse![2];
  const place=forward?.[2]??reverse![1];
  if (/\b(?:news|former|first|and|meet|meeting|address|history|latest|salary|visit|election)\b/.test(place)) return;
  const locations:Record<string,string>={usa:'the United States',us:'the United States',america:'the United States','united states':'the United States',uk:'the United Kingdom','united kingdom':'the United Kingdom',indian:'India',indias:'India'};
  return (job==='pm'?'Prime Minister':job==='cm'?'Chief Minister':titleCase(job))+' of '+(Object.hasOwn(locations,place)?locations[place]:titleCase(place));
}

export const presidents='https://www.usa.gov/presidents';
function usaPresident(body:string) {
  const text=plain(body.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/g,' '));
  const marker=/\bcurrent president of the United States is\s+/i.exec(text);
  if (!marker) return;
  const tail=text.slice(marker.index+marker[0].length);
  const name=/^([\p{Lu}][\p{L}’'-]+(?: (?:[\p{Lu}]\.|[\p{Lu}][\p{L}’'-]+)){1,5})\s*(?=\.|$)/u.exec(tail)?.[1];
  if (name) return answer(sentence(name,'President of the United States'),'USA.gov · Current president',presidents);
}

function wikiLink(title:string) {
  return 'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'));
}
async function lead(title:string,read:Read) {
  const result=JSON.parse(await read(url(wiki,{action:'parse',page:title,redirects:'1',section:'0',prop:'text',format:'json',formatversion:'2',origin:'*'}))).parse;
  if (!result?.text || !result.title || result.title.toLowerCase()!==title.toLowerCase()) return;
  const page=document.createElement('template');
  page.innerHTML=result.text;
  page.content.querySelectorAll('script,style,sup,.mw-editsection').forEach(el=>el.remove());
  return page.content;
}

function birthAge(raw:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return;
  const [y,m,d]=raw.split('-').map(Number);
  const now=new Date(), mm=now.getMonth()+1;
  const age=now.getFullYear()-y-Number(m>mm || (m===mm && d>now.getDate()));
  if(age>=18 && age<120 && new Date(Date.UTC(y,m-1,d)).toISOString().startsWith(raw)) return age;
}

// Use the current holder's linked biography only. No name, tenure or age is
// baked into the weights, and arbitrary source URLs never enter the reader.
async function incumbent(office:string,read:Read,detail?:Detail) {
  const page=await lead(office,read);
  if(!page) return;
  for(const row of page.querySelectorAll('table.infobox tr')) {
    const rowText=plain(row.textContent||'');
    if (!/^incumbent/i.test(rowText) || /^incumbent\s*(vacant|none)/i.test(rowText)) continue;
    const link=Array.from(row.querySelectorAll('a')).find(a=>{
      const href=a.getAttribute('href')||'';
      return /^(?:\/wiki\/|\.\/)[^:#]+$/.test(href) && !/^(?:incumbent|acting|interim)$/i.test(plain(a.textContent||'')) && plain(a.textContent||'');
    });
    const name=plain(link?.textContent||'');
    if (!link || !/^[\p{L}][\p{L} .’'-]{1,75}$/u.test(name) || /^(?:vacant|none|acting|interim|unknown|since)$/i.test(name)) continue;
    const result=answer(sentence(name,office),'Wikipedia · '+office,wikiLink(office));
    if(!detail) return result;
    if(detail==='since') {
      const since=/since\s*((?:\d{1,2} [A-Za-z]+ |[A-Za-z]+ \d{1,2},? )\d{4})/i.exec(rowText)?.[1];
      if (!since || !Number.isFinite(Date.parse(since)) || Date.parse(since)>Date.now()) return;
      result.content=name+' has served as '+office+' since '+since+'.';
      return result;
    }
    const title=decodeURIComponent(link.getAttribute('href')!.replace(/^(?:\/wiki\/|\.\/)/,'')).replaceAll('_',' ');
    if (title.length>100 || !/^[\p{L}][\p{L} ’.'()-]+$/u.test(title)) return;
    const bio=await lead(title,read);
    if (!bio) return;
    if (detail==='profile') {
      const para=Array.from(bio.querySelectorAll('p')).map(p=>plain(p.textContent||'')).find(text=>text.length>60 && text.includes(name.split(' ').at(-1)!));
      if (!para) return;
      const first=para.split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
      result.content=first.length<=380?first:first.slice(0,375).replace(/\s+\S*$/,'')+'…';
    } else if (detail==='age') {
      const age=birthAge(plain(bio.querySelector('table.infobox .bday')?.textContent||''));
      if(!age) return;
      result.content=name+' is '+age+' years old.';
    } else {
      const row=Array.from(bio.querySelectorAll('table.infobox tr')).find(r=>/^political party$/i.test(plain(r.querySelector('th')?.textContent||'')));
      const party=plain(row?.querySelector('td')?.textContent||'');
      if (!party || party.length>90 || /[;<>]/.test(party)) return;
      result.content=name+' · Political party · '+party;
    }
    result.sources.push({label:'Wikipedia · '+name,href:wikiLink(title)});
    return result;
  }
}

const pmIndia='Prime Minister of India';
async function officeAnswer(office:string,read:Read,detail?:Detail) {
  if(!detail && (office===pmIndia || office==='President of the United States')) {
    try {
      const direct=office===pmIndia?indiaPM(await read(profile)):usaPresident(await read(presidents));
      if(direct) return direct;
    } catch(e) { if(e instanceof Offline) throw e; }
  }
  return incumbent(office,read,detail);
}

function sky(code:number) {
  if (code===0) return 'clear skies';
  if (code===1) return 'mostly clear skies';
  if (code===2) return 'partly cloudy skies';
  if (code===3) return 'overcast skies';
  if (code===45||code===48) return 'fog';
  if (code>=51&&code<=57) return 'drizzle';
  if (code>=61&&code<=67) return 'rain';
  if ((code>=71&&code<=77)||code===85||code===86) return 'snow';
  if (code>=80&&code<=82) return 'showers';
  if (code>=95&&code<=99) return 'thunderstorms';
  return '';
}
async function cityAnswer(q:string,read:Read) {
  const timing=/\b(?:time|date)\b/i.test(q);
  const city=q.replace(/^(?:(?:please|tell me|show me|give me|whats|what is|what|how is|hows|is it|will it|the) )+/i,'')
    .replace(/\b(?:weather|forecast|temperature|rain|raining|today|todays|tomorrow|current|currently|local|right now|now|like|for|in|at|of|is it|time|date)\b/gi,' ').replace(/\s+/g,' ').trim();
  if (!city || /^(?:outside|here|my location|near me|my city|there)$/i.test(city))
    return {content:'Which city should I check? Try “'+(timing?'Time in Tokyo':'Weather in Bengaluru')+'”.',sources:[]};
  const place=JSON.parse(await read(url(geo,{name:city,count:'1',language:'en'}))).results?.[0];
  if (!place?.name || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) return;
  const label=plain([place.name,place.country].filter(Boolean).join(', '));
  const source='https://open-meteo.com/en/forecast?latitude='+place.latitude+'&longitude='+place.longitude;
  if (timing && place.timezone) {
    const formatted=new Intl.DateTimeFormat('en-GB',{timeZone:place.timezone,weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date());
    return answer(label+' · '+formatted,'Open-Meteo · Time zone',source);
  }
  const daily=/\b(?:tomorrow|forecast|will it|chance)\b/i.test(q);
  const idx=/\btomorrow\b/i.test(q)?1:0;
  const data=JSON.parse(await read(url(forecast,{
    latitude:String(place.latitude),longitude:String(place.longitude),timezone:'auto',forecast_days:'2',
    current:'temperature_2m,weather_code',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  })));
  if (daily) {
    const d=data.daily, high=d?.temperature_2m_max?.[idx], low=d?.temperature_2m_min?.[idx], chance=d?.precipitation_probability_max?.[idx];
    if (![high,low].every(Number.isFinite) || !d?.time?.[idx]) return;
    const condition=sky(d.weather_code?.[idx]);
    return answer(label+' · '+d.time[idx]+'\n'+Math.round(low)+'–'+Math.round(high)+'°C'+(condition?', '+condition:'')+'.'+
      (Number.isFinite(chance)?' Precipitation chance up to '+chance+'%.':''),'Open-Meteo',source);
  }
  const c=data.current;
  if (!Number.isFinite(c?.temperature_2m) || !c.time) return;
  const condition=sky(c.weather_code);
  return answer(label+' · '+c.temperature_2m+'°C'+(condition?' with '+condition:'')+'.\nLocal forecast time '+plain(c.time.replace('T',' '))+'.','Open-Meteo',source);
}

async function headlines(q:string,read:Read) {
  const search=url(news,{q:q+' when:3d',hl:'en-IN',gl:'IN',ceid:'IN:en'});
  const body=await read(search);
  if (/<!DOCTYPE/i.test(body)) return;
  const doc=new DOMParser().parseFromString(body,'application/xml');
  if (doc.querySelector('parsererror')) return;
  const sources:Source[]=[], lines:string[]=[];
  for (const item of doc.querySelectorAll('channel > item')) {
    const field=(key:string)=>plain(item.querySelector(key)?.textContent||'');
    const href=field('link'), time=Date.parse(field('pubDate'));
    if (!/^https:\/\/news\.google\.com\/(?:rss\/)?articles\/[A-Za-z0-9_-]+(?:\?[^\s]*)?$/.test(href) ||
        !Number.isFinite(time)||time>Date.now()+3600000||time<Date.now()-3*86400000) continue;
    const label=field('source')||'Google News';
    const headline=field('title');
    const title=headline.endsWith(' - '+label)?headline.slice(0,-label.length-3):headline;
    if (!title || lines.some(t=>t.includes(title)) || sources.some(s=>s.href===href)) continue;
    const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(time);
    lines.push((lines.length+1)+'. '+title.slice(0,220));
    sources.push({label:(lines.length)+' · '+label.slice(0,50)+' · '+day,href});
    if (lines.length===3) break;
  }
  if (lines.length) return {content:(/\b(?:news|headlines|current affairs)\b/i.test(q)?'Recent headlines':'I found recent coverage, but couldn’t confirm a direct answer.')+'\n'+lines.join('\n'),sources};
}

async function reference(q:string,read:Read) {
  const data=JSON.parse(await read(url(wiki,{action:'query',generator:'search',gsrsearch:q,gsrlimit:'1',
    prop:'extracts',exintro:'1',explaintext:'1',exchars:'500',format:'json',formatversion:'2',origin:'*'})));
  const page=data.query?.pages?.[0];
  if (!page?.title || !page?.extract || !Number.isInteger(page.pageid)) return;
  const excerpt=plain(page.extract).split(/(?<=\.)\s+/)[0].slice(0,320);
  if (excerpt.length<15 || /may refer to/i.test(excerpt)) return;
  return answer(excerpt,'Wikipedia · '+page.title,'https://en.wikipedia.org/?curid='+page.pageid);
}

export async function findAnswer(question:string,read:Read,subject?:Subject):Promise<Answer|undefined> {
  if(subject?.kind==='office') {
    const {title,note}=officeFor(subject);
    const result=await officeAnswer(title,read,subject.detail);
    if(result && note && !subject.detail) result.content=note+result.content;
    return result;
  }
  if(subject?.kind==='unspecified') return;
  if(subject) question=description(subject);
  const q=plain(question).replace(/[’']/g,'').replace(/[!?.]+$/,'')
    .replace(/^(?:please )?(?:google(?: search)?|search(?: google| online| the web| the internet)?|look up online|check online)(?: for)?\s+/i,'').trim();
  if (!q) return;
  const office=officeTitle(q);
  if (office==='Prime Minister of the United States') return findAnswer(question,read,{kind:'office',role:'Prime Minister',place:'the United States'});
  if (office) return officeAnswer(office,read);
  if (/\b(?:weather|forecast|temperature|will it rain|is it raining|time in|time is it in|date in)\b/i.test(q) &&
      !/\b(?:news|yesterday|last|next week|this week|climate|history|alert)\b/i.test(q)) return cityAnswer(q,read);
  const pair=/\b(?:(\d+(?:\.\d+)?)\s+)?([a-z]{3}) (?:to|in) ([a-z]{3})\b/i.exec(q);
  if (pair && /\b(?:usd|inr|eur|gbp|jpy|cad|aed|aud|cny|sgd|krw|nzd|chf|rub)\b/i.test(q)) {
    const [,amount='1',from,to]=pair, base=from.toUpperCase(),quote=to.toUpperCase();
    const href=url(rates,{base,quotes:quote});
    const rate=JSON.parse(await read(href)).find((r:{base:string;quote:string})=>r.base===base && r.quote===quote);
    if (!rate?.date || !Number.isFinite(rate.rate) || rate.rate<=0 || !Number.isFinite(Number(amount)*rate.rate)) return;
    return answer(amount+' '+base+' ≈ '+(Number(amount)*rate.rate).toLocaleString('en-IN',{maximumSignificantDigits:6})+' '+quote+'.\nReference rate for '+rate.date+'.','Frankfurter',href);
  }
  if (/^(?:please )?(?:google |search |look up |check online )/i.test(question) &&
      !/\b(?:now|recent|latest|update|news|price|today|current|live|score|results?)\b/i.test(q)) {
    const entry=await reference(q,read);
    if (entry) return entry;
  }
  return headlines(q,read);
}

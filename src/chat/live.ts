// These checks run before either local engine. No networking occurs here.
export type LookupState = 'manual' | 'offline' | 'opened' | 'failed' | 'searching' | 'answered' | 'cancelled' | 'empty';
export type LiveRoute = {kind:'clock'; answer:string} | {kind:'lookup'; automatic:boolean; subject?:import('./context').Subject} | null;

const normalise = (text:string) => text.normalize('NFKC').toLowerCase()
  .replace(/[’‘']/g,'').replace(/[\s,]+/g,' ').trim().replace(/[?!.]+$/,'').trim();

function deviceTime(question:string,now:Date) {
  const relative=/^(?:(?:what|which) (?:is the )?)?(?:(?:day|date) (?:is |of |for )?)?(tomorrow|yesterday)(?:s? (?:day|date))?$/.exec(question);
  if (relative) {
    now=new Date(now);
    now.setDate(now.getDate()+(relative[1]==='tomorrow'?1:-1));
    return new Intl.DateTimeFormat('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(now);
  }
  const q=question.replace(/^(?:hey (?:fold )?|hi fold )/,'')
    .replace(/^(?:(?:can|could|would) (?:you|u) |please |pls |tell me |give me |show me |whats |what (?:is|s) |whats the |what |the |is it )+/,'')
    .replace(/ (?:please|pls)$/,'').replace(/\bright now\b/g,'now').replace(/^(?:my |local |current |todays |today |now )+/,'')
    .replace(/ (?:is it|is|it is|it|for|of|on|as of|today|now|here|currently|exactly|on my phone|in my time zone|in my timezone|in my location)+$/,'')
    .replace(/ (?:today|now)$/,'').replace(/ (?:is it|is|of|for)$/,'');
  const date = () => new Intl.DateTimeFormat('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(now);
  const time = () => new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(now);
  if (/^(?:whats|what is|what day is) today$/.test(question)) return date();
  if (/^(?:date|day|day of the week|day of week|todays date|which day|aaj ki date|aaj kya date hai|aaj ki date kya hai|aaj ki tarikh|आज की तारीख|आज की तारीख क्या है|ಇವತ್ತಿನ ದಿನಾಂಕ)$/.test(q)) return date();
  if (/^(?:time|local time|current time|time is it|samay|abhi time kya hai)$/.test(q)) return time();
  if (/^(?:date (?:and |& )?time|time (?:and |& )?date|date today and time)$/.test(q)) return date()+' · '+time();
  if (/^(?:year|month|year are we in|month are we in)$/.test(q)) return new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric'}).format(now);
  return '';
}

const requestSearch = /^(?:(?:please|pls|can you|could you) )?(?:google (?:it|this|for|search)|search (?:google|online|the web|the internet)|look (?:it |this )?up online|check (?:on google|online))\b/;
const role = /\b(?:prime minister|p\.?m\.?|chief minister|cm|president|vice president|governor|mayor|chancellor|king|queen|ceo|chairperson|captain|head coach|chief justice|finance minister|home minister|defence minister|education minister|health minister|minister of [\w ]+|leader|mp|mla)\b/;
const status = /\b(?:latest|currently|current|today|todays|tonight|now|right now|recent|recently|live|yesterdays?|last night|tomorrows?|this (?:week|month|year|season)|upcoming|as of|breaking)\b/;
const events = /\b(?:news|headlines|weather|forecast|temperature|rain|air quality|aqi|sunrise|sunset|traffic|score|scores|standings|leaderboard|fixtures?|results?|election|polls?|matches|match|updates?|version|release|price|prices|stock|stocks|rates?|exchange rate|market cap|value|train status|flight status|schedule|timetable|deadline|cutoff|rankings?|availability|available|opening hours|net worth|population|trending|current affairs|officeholder)\b/;
const historical = /\b(?:was|were|did|former|previous|first|last century|history of|historical|founded|invented|in (?:1[0-9]{3}|20[0-9]{2}))\b/;
const fixed = /^(?:explain|define|what is meant by|what does|how does|why does|how do|what causes|difference between|teach me|summari[sz]e|translate|rewrite|proofread|correct the grammar)\b/;
const creative = /^(?:(?:can you|could you|pls|please|help me|i want to) )*(?:write|create|make|design|draft|draw|build|implement|debug|fix|generate|code|program|plan|compose|tell me a joke|give me (?:a )?(?:code|plan|routine|story))\b/;

export function canAutoSearch(text:string) {
  // Keep likely private inputs and pasted blocks behind a separate tap.
  text=text.replace(/^(?:please )?(?:can you )?(?:tell|give|show) me /i,'');
  return text.length <= 240 && !/[\n\r]/.test(text) && text.replace(/[^0-9]/g,'').length < 9 &&
    !/@|https?:\/\/|\b\d{6,}\b|(?:\b(?:i|me|my|we|password|secret|passcode|otp|token|api[ _-]?key|address|aadhaar|aadhar|passport|account number|phone number|email|medical report|diagnosis|pin code|dob|bank details)\b)/i.test(text);
}

function changingFact(q:string) {
  if (requestSearch.test(q) || /^(?:search (?:for )?|google (?!maps|drive|docs|chrome|sheets|play)\S)/.test(q)) return true;
  if (/\b(?:usd|inr|eur|gbp|jpy|cad|aed|aud|cny|sgd|krw|nzd|chf|rub) (?:in|to) [a-z]{3}\b/.test(q)) return true;
  if (/^(?:weather|temperature|forecast|aqi) [\p{L} -]+$/u.test(q) && !/\b(?:meaning|definition|forecast|cycle|app|science|conversion)\b/.test(q)) return true;
  if (q==='weather') return true;
  if (/^(?:what is |whats |explain |define )?(?:current(?: in physics)?|live streaming|live music|live tv|time travel|weather forecast|a weather forecast|the weather cycle)$/.test(q)) return false;
  if (/^(?:hi |hello |hey )?(?:how are (?:you|u)|how is (?:your|my) day|what (?:should|can) (?:i|we) do|what are you doing|what did i ask|how was my day|can you (?:help|chat))\b/.test(q)) return false;
  if (/\b(?:todays? (?:date|time)|current (?:date|time))\b/.test(q) && /\b(?:calculate|format|using|program|javascript|python|java|code|sql|html|kotlin|excel)\b/.test(q)) return false;
  if (/^(?:what is |whats |define |explain )?(?:electric(?:al)? current|current (?:electricity|density|account|affairs meaning)|alternating current|direct current|live wire|weathering|weather|a prime minister|a president|a ceo|time|a date)$/.test(q)) return false;
  if (/\b(?:how (?:can|do|to)|code|snippet|script|function|javascript|python|java|sql|html|kotlin)\b/.test(q) &&
      /\b(?:display|print|get|format|fetch|show|calculate|parse|insert|code|function|script)\b/.test(q) && !/\b(?:latest version|latest release)\b/.test(q)) return false;
  if (creative.test(q) && !/\b(?:latest|current affairs|todays news|current (?:pm|president|prime minister))\b/.test(q)) return false;
  if (fixed.test(q) && !/\b(?:latest|recent news|currently|today)\b/.test(q)) return false;
  const fresh=status.test(q);
  if (/\bnext\b/.test(q) && /\b(?:match|game|fixture|flight|train|election|race|exam|launch|release|concert)\b/.test(q) &&
      !/\b(?:story|plan|prepare|study|practice|tips|advice|strategy|historical|history)\b/.test(q)) return true;
  if (/\b(?:current events|today in the news|news right now)\b/.test(q)) return true;
  if (/\b(?:news (?:about|on|from|in)|whats new in|headlines (?:in|from)|gold price|price of|market price|exchange rate|price in|petrol rate|usd to inr|inr to usd)\b/.test(q) && !historical.test(q)) return true;
  if (!fresh && historical.test(q)) return false;
  if (/\b(?:current|direct|alternating|electric) (?:flows?|flowing|through|electricity|density|account|in a circuit|in a wire|in the circuit|voltage|resistance)\b/.test(q) && !/\b(?:now|today|latest)\b/.test(q)) return false;
  if (/^(?:who is |whos |name |the )?(?:[a-z]+s? )?(?:prime minister|chief minister|president|pm|cm|ceo|governor|mayor|home minister)$/.test(q) && !/^(?:a |what is |what does )/.test(q)) return true;
  if (role.test(q) && (fresh || /\b(?:who is|whos|who are|name (?:of )?|of|for|k[aie]|kon|kaun)\b/.test(q) ||
      /^(?:india|indias|indian|us|usa|uk|karnataka|our|the) /.test(q))) return true;
  if (/\b(?:latest|breaking news|news today|current affairs|today news|recent developments|recent events|whats happening|what happened today|near me|open now|right now|as of today)\b/.test(q)) return true;
  if (fresh && (events.test(q) || /\b(?:time|date|day|year|won|winning|happened)\b/.test(q))) return true;
  if (fresh && /^(?:who|what|whats|which|when|how much|where|is|are|did)\b/.test(q) && !/\b(?:should|i|my|me|you|we|would|could)\b/.test(q)) return true;
  if (/\b(?:weather (?:in|for|at|near|like)|weather$|forecast|will it rain|is it raining|temperature (?:in|at|outside)|time in|time is it in|date in|live (?:scores?|results?|match)|score of|match score|train status|flight status|stock price|share price|gold rate|petrol price|exchange rate|air quality in|traffic in|who won (?:the )?(?:match|election))\b/.test(q)) return true;
  if (/^(?:news|headlines|ipl score|sports scores?|aqi|weather|price of .+|how much (?:does|is) .+ (?:cost|worth)|.+ (?:price|prices|news|score|results?|release date|exam date|cutoff|deadline|status|updates?))$/.test(q)) return true;
  return /(?:आज|अभी|वर्तमान|मौसम|ताज़ा|प्रधानमंत्री कौन|आज की खबर|ಇಂದಿನ|ಪ್ರಸ್ತುತ|ಹವಾಮಾನ)|\b(?:aaj|abhi|mausam|aajkal|ivattu|indina)\b/.test(q);
}

export function liveRoute(text:string,now=new Date()):LiveRoute {
  const q=normalise(text);
  if (!q) return null;
  const answer=deviceTime(q,now);
  if (answer) return {kind:'clock',answer};
  if (changingFact(q)) return {kind:'lookup',automatic:canAutoSearch(text)};
  return null;
}

export const lookupText: Record<LookupState,string> = {
  offline: 'I’m offline and can’t verify this yet. Connect to Wi-Fi or mobile data, then tap Try again.',
  manual: 'This needs a live source. Tap Search online to check just this question.',
  opened: 'This question was opened in your browser. Search again for an answer here.',
  searching: 'Checking live sources…',
  cancelled: 'Search stopped. Tap Try again to check this question.',
  failed: 'I couldn’t reach a reliable source. Check your connection and try again.',
  empty: 'I couldn’t verify an answer from the sources I checked. Try a more specific question.',
  answered: ''
};

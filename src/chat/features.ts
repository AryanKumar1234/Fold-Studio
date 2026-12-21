// Identical features for the CPU trainer and the offline WebView. Geography is
// represented by type, so a country need not appear in the training corpus.
export const labels=['local','follow','office','weather','time','news','exchange'] as const;
export type Intent=typeof labels[number];
export type Place={name:string; type:'country'|'state'|'city'};
const places=new Map<string,Place>();
export const currencies=new Set('usd inr eur gbp aud cad sgd jpy chf nzd cny hkd krw aed thb rub pkr bdt sar idr zar mxn brl lkr myr'.split(' '));
export function clean(text:string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/\bu\.\s?s\.(?:\s?a\.?)?/g,'usa').replace(/\bu\.\s?k\.?/g,'uk')
    .replace(/\b([pc])\.\s?m\.?/g,'$1m').replace(/\b(\w+)[’']s\b/g,(_,w)=>['what','who','how','where','it'].includes(w)?w+' is':w)
    .replace(/[^\p{L}\p{M}\d]+/gu,' ').trim().replace(/\s+/g,' ');
}
function add(name:string,type:Place['type'],aliases:string[]=[]){
  for (const s of [name,...aliases]) places.set(clean(s),{name,type});
}
if (typeof Intl.DisplayNames==='function') {
  const english=new Intl.DisplayNames('en',{type:'region'});
  const regions='AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW';
  for (const code of regions.split(' ')) {
    const name=english.of(code);
    if (name && name!==code) add(name,'country');
  }
}
for(const name of 'Canada|Germany|France|Australia|Japan|Spain|Nepal|Pakistan|Bangladesh|Brazil|Sri Lanka|Italy|Russia|South Korea|South Africa|Singapore|New Zealand|China'.split('|')) add(name,'country');
add('the United States','country',['US','USA','America','United States','United States of America','the United States of America','the USA','the US','US of A','American','U S A','U S','अमेरिका','ಅಮೆರಿಕ']);
add('the United Kingdom','country',['UK','United Kingdom','Britain','Great Britain','the UK','British']);
add('India','country',['Indian','Bharat','Hindustan','भारत','इंडिया','ಭಾರತ']);
add('the United Arab Emirates','country',['UAE','United Arab Emirates']);
add('the Netherlands','country',['Netherlands','Holland']);
add('the Philippines','country',['Philippines']);
for(const name of 'Karnataka|Maharashtra|Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Kerala|Madhya Pradesh|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Jammu and Kashmir|Puducherry|California|Texas|Florida'.split('|')) add(name,'state');
for(const name of 'Delhi|New Delhi|Pune|Hyderabad|Kochi|Lucknow|Mangaluru|Hubballi|Ahmedabad|Anekal|Chandigarh|Patna|Coimbatore|Jaipur|Bhopal|Indore|Surat|Noida|Gurugram|Agra|Ranchi|Dubai|Abu Dhabi|London|Tokyo|New York|Los Angeles|San Francisco|Berlin|Washington DC|Paris|Chicago|Sydney|Melbourne|Vancouver|Toronto|Ottawa|Boston|Seattle|Seoul|Beijing|Shanghai|Hong Kong|Rome|Madrid|Amsterdam|Bangkok|Dublin|Auckland|Kathmandu|Lahore|Dhaka|Moscow|Doha|Colombo|Islamabad|Liverpool|Manchester|Mumbai|Barcelona|Brisbane|Perth|Austin'.split('|')) add(name,'city');
add('Bengaluru','city',['Bangalore','Blr','ಬೆಂಗಳೂರಿನಲ್ಲಿ','ಬೆಂಗಳೂರು']);
add('Chennai','city',['Madras']);add('Mumbai','city',['Bombay']);
add('Kolkata','city',['Calcutta']);add('Mysuru','city',['Mysore']);
add('New York','city',['NYC','New York City']);
export function locate(text:string) { return places.get(clean(text)); }
export function analyse(raw:string) {
  // Only interpret the colloquial "the States" in a short place follow-up.
  const words=clean(raw).replace(/^((?:what about |how about |what abt |and |in |for )*)the states$/,'$1usa').split(' ');
  const found:Place[]=[];
  const tokens:string[]=[];
  for(let i=0;i<words.length;){
    let width=Math.min(words.length-i,5), place:Place|undefined;
    for(;width>0;width--){
      place=places.get(words.slice(i,i+width).join(' '));
      if (place) break;
    }
    if (place) { found.push(place); tokens.push('@'+place.type); i+=width; }
    else {
      const w=words[i++];
      tokens.push(currencies.has(w)?'@money':/^\d+$/.test(w)?'@num':w);
    }
  }
  const features=new Set(['#bias',tokens.length<=2?'#short':tokens.length<=6?'#medium':'#long']);
  for(let i=0;i<tokens.length;i++){
    features.add('w:'+tokens[i]);
    features.add('b:'+(tokens[i-1]??'^')+' '+tokens[i]);
  }
  return {tokens,found,features:[...features]};
}

// Run from an isolated directory containing playwright-core after the web build.
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage({viewport:{width:360,height:740}, serviceWorkers:'block'});
  const snap = async name => {
    await page.waitForTimeout(400);
    await page.screenshot({path:'ui-checks/'+name+'.png'});
    const width = await page.evaluate(()=>document.querySelector('.studio-page')?.scrollWidth ?? document.body.scrollWidth);
    console.log('Layout',name,width);
  };
  const errors = [];
  page.on('pageerror', e => { console.error(e.message); errors.push(e.message); });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ?
    route.continue() : route.abort());
  const url='http://127.0.0.1:4173/';
  await page.route('**/models/*.bin', route => route.abort());
  await page.goto(url);
  await page.getByRole('button',{name:'Retry'}).waitFor({timeout:10000});
  await page.unroute('**/models/*.bin');
  await page.getByRole('button',{name:'Retry'}).click();
  const picker = page.getByRole('button',{name:'Choose or install a model'});
  await picker.waitFor({timeout:10000});
  await page.context().setOffline(true);
  for (const [index,temp] of [0.25,1.50].entries()) {
    await picker.click();
    const slider = page.locator('#chat-temp');
    if (temp===1.5) await slider.press('End');
    assert.equal(Number(await slider.inputValue()), temp);
    await page.getByRole('button',{name:'Close models'}).click();
    await page.getByLabel('Message input').fill('Hi');
    await page.getByRole('button',{name:'Send message',exact:true}).click();
    await page.getByText("Hi! I'm Fold. What would you like to learn today?",{exact:true}).nth(index).waitFor({timeout:10000});
    console.log('Offline greeting verified at temperature', temp);
  }
  await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('button',{name:'Architecture',exact:true}).click();
  await page.getByRole('heading',{name:'Architecture & Optimizer'}).waitFor();
  const button = name => page.getByRole('button',{name,exact:true});
  const back = async () => assert.equal(await page.evaluate(()=>window.foldBack()),true);
  const menu = async name => {
    await button('Open navigation').click();
    await page.getByRole('dialog',{name:'Navigation'}).getByRole('button',{name,exact:true}).click();
    await page.getByRole('dialog',{name:'Navigation'}).waitFor({state:'hidden'});
  };
  await button('Back').click();
  const editor = page.getByLabel('Message input');
  await editor.fill('Keep my draft');
  await picker.click();
  await back();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await button('Open navigation').click();
  await back();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await picker.click();
  await button('Open Training').click();
  await button('Continue +100').waitFor();
  await snap('training');
  await button('Run +20').click();
  await button('Pause Training').waitFor();
  await back();
  await picker.waitFor();
  assert.equal(await editor.inputValue(),'Keep my draft');
  await button('Training in progress').click();
  await button('Pause Training').click();
  await page.locator('.train-heading').getByText('Paused').waitFor();
  const step = await page.locator('.train-progress strong').innerText();
  assert.ok(Number(step.replace(/,/g,'')) > 2400);
  await menu('Playground');
  await button('Generate Completion').waitFor();
  await back();
  await button('Resume Training').waitFor();
  await button('Back').click();
  await picker.waitFor();
  assert.equal(await editor.inputValue(),'Keep my draft');
  assert.equal(await page.evaluate(()=>window.foldBack()),false);
  console.log('Navigation during real worker training passed, paused at step',step);
  await page.context().setOffline(false);
  // Script the transport only. ModelPackTest covers the real HTTPS installer.
  await page.addInitScript(() => {
    const packs = {};
    for (const [id,total] of Object.entries({'15':1117320736,'2':1280835840,'3':2104932768,'4':2740937888})) {
      const installed = id==='15' && localStorage.getItem('fold.chat.selected')==='legacy';
      packs[id] = {installed,bytes:installed?total:0,total};
    }
    window.FoldModels = {
      postMessage(body) {
        const {op,id='',turns=[]} = JSON.parse(body);
        const pack = packs[id];
        const send = change => setTimeout(()=>this.onmessage({data:JSON.stringify({
          event:'state',phase:'idle',packs,id,error:'',...change
        })}),5);
        if (op==='status') send({});
        if (op==='install') {
          if (!pack.bytes) {
            pack.bytes=10000000;
            send({phase:'download'});
          } else {
            pack.installed=true;
            pack.bytes=pack.total;
            send({event:'installed'});
          }
        }
        if (op==='stop') send({});
        if (op==='chat') {
          if (turns.at(-1)==='Give html code') {
            const start = '### Demo\n**Example**\n```html\n<!doctype html>\n<html>\n';
            const body = '<body><h1>Fold</h1><script>window.ranModelCode = true</script></body>\n</html>';
            send({event:'stream',phase:'generating',text:start});
            send({event:'stream',phase:'generating',text:body});
            setTimeout(()=>send({event:'answer',text:start+body+'\n```\nDone.'}),700);
          } else if (turns.at(-1)==='Long response') {
            send({event:'answer',limited:true,text:'```html\n<html>\n<body>Partial'});
          } else send({event:'answer',text:'Response '+id});
        }
        if (op==='remove') {
          pack.installed=false;
          pack.bytes=0;
          send({event:'removed'});
        }
      }
    };
  });
  await page.reload();
  await picker.waitFor();
  await snap('home');
  await button('Open navigation').click();
  await snap('navigation');
  await back();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  for (const tab of ['Dataset','Architecture','Playground','Repository']) {
    await menu(tab);
    await snap(tab);
    await back();
    await picker.waitFor();
  }
  await page.setViewportSize({width:360,height:390});
  await editor.fill('typing');
  await snap('keyboard');
  await editor.fill('');
  await page.setViewportSize({width:360,height:740});
  for (const id of ['15','2','3','4']) {
    const size = id==='15'?'1.5B':id+'B';
    await picker.click();
    await button('Install Fold '+size).waitFor();
    if (id==='15') await snap('models');
    await button('Install Fold '+size).click();
    await button('Pause Fold '+size).click();
    if (id==='4') await snap('paused');
    await button('Resume Fold '+size).click();
    await page.getByText('Fold Chat '+size+' · Local + web',{exact:true}).waitFor();
    await editor.fill('Hello');
    await button('Send message').click();
    await page.getByText('Response '+id,{exact:true}).waitFor();
    console.log('Install, pause, resume and chat passed for',size);
  }
  await picker.click();
  await button('Use Fold 2B').click();
  await page.getByText('Response 2',{exact:true}).waitFor();
  assert.equal(await page.getByText('Response 4',{exact:true}).count(),0);
  await button('New chat').click();
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await editor.fill('Give html code');
  await button('Send message').click();
  const code = page.locator('.fold-code pre code');
  await code.filter({hasText:'</html>'}).waitFor();
  await page.getByText('Done.',{exact:true}).waitFor();
  assert.equal(await page.locator('.fold-code script').count(),0);
  assert.equal(await page.evaluate(()=>!!window.ranModelCode),false);
  assert.equal(await page.locator('.fold-reply strong').innerText(),'Example');
  assert.equal(await page.locator('.fold-code').count(),1);
  assert.equal(await page.evaluate(()=>document.querySelector('.fold-thread').scrollWidth <= document.querySelector('.fold-thread').clientWidth),true);
  await snap('html');
  await button('Copy code').click();
  await button('Copied').waitFor();
  const content = await page.evaluate(()=>navigator.clipboard.readText());
  assert.equal(content,await code.textContent());
  assert.ok(content.startsWith('<!doctype html>') && content.endsWith('</html>'));
  await editor.fill('Long response');
  await button('Send message').click();
  await page.getByText(/Response limit reached/).waitFor();
  assert.equal(await page.locator('.fold-code').count(),2);
  console.log('Code fences, HTML escaping, clipboard and limit notice passed');
  await picker.click();
  await button('Remove Fold 3B').click();
  await button('Remove').click();
  await button('Install Fold 3B').waitFor();
  await button('Active Fold 2B').waitFor();
  await button('Close models').click();
  const historyButton = page.locator('.fold-top').getByRole('button',{name:'Chat history'});
  const panel=page.getByRole('dialog',{name:'Chat history'});
  const search=page.getByRole('searchbox',{name:'Search chats'});
  await historyButton.click();
  await button('Options for Give html code').click();
  await button('Rename').click();
  await page.getByLabel('Chat name').fill('HTML demo');
  await button('Save name').click();
  await button('Options for HTML demo').click();
  await button('Pin').click();
  await panel.getByRole('heading',{name:'Pinned'}).waitFor();
  await snap('history');
  await button('Options for HTML demo').click();
  await snap('options');
  await button('Copy chat').click();
  await page.getByText('Chat copied',{exact:true}).waitFor();
  assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).includes('<!doctype html>'));
  const exported=page.waitForEvent('download');
  await button('Export Markdown').click();
  assert.equal((await exported).suggestedFilename(),'HTML demo.md');
  await button('Duplicate').click();
  await panel.waitFor({state:'hidden'});
  await page.getByText('Copy of HTML demo',{exact:true}).waitFor();
  await historyButton.click();
  await button('Options for Copy of HTML demo').click();
  await button('Archive').click();
  await button('Archived').click();
  await button('Options for Copy of HTML demo').click();
  await button('Restore').click();
  await button('Chats').click();
  await button('Options for Copy of HTML demo').click();
  await button('Delete').click();
  await button('Cancel').click();
  await button('Delete').click();
  await button('Delete permanently').click();
  await button('Open Copy of HTML demo').waitFor({state:'detached'});
  await search.fill('Response 3');
  await panel.getByRole('button',{name:'Open Hello',exact:true}).click();
  await page.getByText('Response 3',{exact:true}).waitFor();
  await page.getByText('Install Fold Chat 3B to continue this chat').waitFor();
  console.log('Chat name, pin, copy, export, duplicate, archive, restore, delete and missing model passed');
  await page.evaluate(()=>localStorage.setItem('fold.chat.selected','legacy'));
  await page.reload();
  await page.getByText('Fold Chat 1.5B · Local + web',{exact:true}).waitFor();
  console.log('Isolated histories, removal and v1.4 preference passed with scripted transport');
  await historyButton.click();
  await panel.getByRole('heading',{name:'Pinned'}).waitFor();
  await button('Open Copy of HTML demo').waitFor({state:'detached'});
  await search.fill('long response');
  await button('Open HTML demo').click();
  await page.getByText('Done.',{exact:true}).waitFor();
  assert.equal(await page.locator('.fold-code').count(),2);
  await historyButton.click();
  await button('Options for HTML demo').click();
  await button('Unpin').click();
  await button('Open Hi').click();
  assert.equal(await page.getByText("Hi! I'm Fold. What would you like to learn today?",{exact:true}).count(),2);
  await historyButton.click();
  await back();
  await panel.waitFor({state:'hidden'});
  console.log('Local model history, pins and Fold Core threads survived a full reload');
  const ask=async text=>{ await editor.fill(text); await button('Send message').click(); };
  const searches=[];
  // Local fixtures check extraction, search encoding, freshness and plain-text rendering.
  const profile='https://www.pmindia.gov.in/en/pms-profile/';
  const cors={'access-control-allow-origin':'*'};
  await page.route(profile,async route=>{
    searches.push(route.request().url());
    await route.fulfill({headers:cors,contentType:'text/html',body:"<div>Shri Test Leader was sworn-in as India's Prime Minister.</div>"});
  });
  await page.route('https://news.google.com/**',async route=>{
    searches.push(route.request().url());
    const date=new Date().toUTCString();
    const item=(title,link,day)=>'<item><title>'+title+'</title><link>'+link+'</link><pubDate>'+day+'</pubDate><source>Test News</source></item>';
    const href='https://news.google.com/rss/articles/example';
    const body='<rss><channel>'+item('Untrusted','https://example.com',date)+
      item('Outdated',href+'2','Fri, 01 Jan 2021 12:00:00 GMT')+
      item('India &amp; UK report - Test News',href,date)+'</channel></rss>';
    await route.fulfill({headers:cors,contentType:'application/xml',body});
  });
  await page.route('https://en.wikipedia.org/**',async route=>{
    searches.push(route.request().url());
    const body=JSON.stringify({parse:{title:'President of India',text:'<table class="infobox"><tr><td>Incumbent <a href="/wiki/Example_Leader">Example Leader</a> since last month</td></tr></table>'}});
    await route.fulfill({headers:cors,contentType:'application/json',body});
  });
  const usa='https://www.usa.gov/presidents';
  const usAnswer='The United States has no prime minister. Sample President is the current President of the United States.';
  await page.route(usa,async route=>{
    searches.push(route.request().url());
    await route.fulfill({headers:cors,contentType:'text/html',body:'The current president of the United States is Sample President.'});
  });
  await button('New chat').click();
  await page.context().setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await ask('Today’s date');
  await page.getByText('Device clock',{exact:true}).waitFor();
  const today=await page.evaluate(()=>new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date()));
  await page.getByText(today,{exact:true}).waitFor();
  await ask('Current pm of India');
  await page.getByText(/Connect to Wi-Fi or mobile data/).waitFor();
  await snap('offline');
  assert.equal(searches.length,0);
  await page.context().setOffline(false);
  await page.waitForFunction(()=>navigator.onLine);
  assert.equal(searches.length,0);
  await button('Try again').click();
  await page.getByText('Test Leader is the current Prime Minister of India.',{exact:true}).waitFor();
  assert.deepEqual(searches,[profile]);
  assert.equal(await page.locator('.live-sources a').getAttribute('href'),profile);
  await ask('What about usa');
  await page.getByText(usAnswer,{exact:true}).waitFor();
  await snap('usa-core');
  assert.deepEqual(searches,[profile,usa]);
  await ask('Latest news in India & UK');
  await page.getByText(/India & UK report/).waitFor();
  assert.equal(await page.getByText(/Untrusted|Outdated/).count(),0);
  assert.equal(new URL(searches[2]).searchParams.get('q'),'Latest news in India & UK when:3d');
  await snap('headlines');
  await ask('President of India');
  await page.getByText('Example Leader is the current President of India.',{exact:true}).waitFor();
  assert.equal(page.context().pages().length,1);
  await button('Auto-search online').click();
  await ask('Live cricket score');
  await page.getByText(/This needs a live source/).waitFor();
  // Wait for the actual IndexedDB commit before tearing down this page. The UI updates
  // synchronously, but the browser can abort an unfinished transaction on reload.
  const lastLookup=await page.evaluate(async()=>{
    const value=request=>new Promise((resolve,reject)=>{
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    const db=await value(indexedDB.open('fold-studio-chats',1));
    try {
      const selection=await value(db.transaction('selection').objectStore('selection').get('current'));
      const chat=await value(db.transaction('threads').objectStore('threads').get(selection.core));
      return [chat.messages.at(-2).content,chat.messages.at(-1).lookup];
    } finally { db.close(); }
  });
  assert.deepEqual(lastLookup,['Live cricket score','manual']);
  await page.reload();
  await picker.waitFor();
  await snap('reopened');
  await page.getByText(/This needs a live source/).waitFor();
  assert.equal(await button('Auto-search online').getAttribute('aria-pressed'),'false');
  assert.equal(searches.length,4);
  assert.equal(await page.locator('.live-sources a').count(),4);
  await page.getByText(usAnswer,{exact:true}).waitFor();
  // A later question must not change the resolved query used by Refresh.
  await page.locator('article').filter({hasText:usAnswer}).getByRole('button',{name:'Refresh'}).click();
  await page.getByText(usAnswer,{exact:true}).waitFor();
  assert.equal(searches.length,5);
  assert.equal(searches[4],usa);
  await button('Auto-search online').click();
  console.log('Local date, offline response, retry, inline answers, privacy and no search on reload passed');

  // Run the same route through the WebView protocol, including no validated network.
  await page.addInitScript(()=>{
    window.lookups=[];
    window.FoldSearch={
      postMessage(raw) {
        const {id,op,url}=JSON.parse(raw);
        window.lookups.push({op,url});
        if(op!=='read'||window.hold) return;
        const state=window.connected?'ok':'offline';
        const body=window.failure?'{}':url.includes('www.usa.gov')?'The current president of the United States is Sample President.':url.includes('pmindia.gov.in')?"Shri Sample Leader was sworn-in as India's Prime Minister.":
          url.includes('geocoding-api')?JSON.stringify({results:[{name:'Bengaluru',country:'India',latitude:12.97,longitude:77.59}]}):
          JSON.stringify({current:{temperature_2m:23.6,weather_code:2,time:'2026-12-20T22:00'}});
        setTimeout(()=>this.onmessage({data:JSON.stringify({id,state,body})}),5);
      }
    };
  });
  await page.reload();
  await picker.waitFor();
  await picker.click();
  await button('Install Fold 2B').click();
  await button('Pause Fold 2B').click();
  await button('Resume Fold 2B').click();
  await page.getByText('Fold Chat 2B · Local + web',{exact:true}).waitFor();
  await button('New chat').click();
  await ask("Today's date");
  await page.getByText('Device clock',{exact:true}).waitFor();
  await ask('Current pm of India');
  await button('Internet settings').waitFor();
  await snap('lookup');
  await button('Internet settings').click();
  await page.evaluate(()=>{window.connected=true;});
  await button('Try again').click();
  await page.getByText(/Sample Leader is the current Prime Minister of India/).waitFor();
  await button('Refresh').click();
  await page.getByText(/Sample Leader is the current Prime Minister of India/).waitFor();
  await snap('answer');
  await ask('My latest exam results');
  await page.getByText(/This needs a live source/).waitFor();
  await ask('Bengaluru weather');
  await page.getByText(/23.6°C/).waitFor();
  const calls=await page.evaluate(()=>window.lookups.map(item=>item.url||item.op));
  assert.deepEqual(calls.slice(0,4),[profile,'settings',profile,profile]);
  assert.equal(calls.length,6);
  assert.equal(new URL(calls[4]).searchParams.get('name'),'Bengaluru');
  assert.equal(new URL(calls[5]).hostname,'api.open-meteo.com');
  await page.evaluate(()=>{window.hold=true;});
  await ask('PM of India');
  await button('Stop search').click();
  await page.getByText(/Search stopped/).waitFor();
  assert.equal(await page.evaluate(()=>window.lookups.at(-1).op),'cancel');
  await page.evaluate(()=>{window.hold=false;window.failure=true;});
  await button('Try again').click();
  await page.getByText(/couldn’t verify an answer/).waitFor();
  assert.equal(page.context().pages().length,1);
  console.log('Fold 2B inline result, refresh, offline, reconnect, privacy, cancellation and no-result checks passed');
  await page.evaluate(()=>{window.failure=false;});
  for(const size of ['2B','1.5B','3B','4B']){
    if(size!=='2B'){
      await picker.click();
      await button('Install Fold '+size).click();
      await button('Pause Fold '+size).click();
      await button('Resume Fold '+size).click();
      await page.getByText('Fold Chat '+size+' · Local + web',{exact:true}).waitFor();
    }
    await button('New chat').click();
    await page.evaluate(()=>{window.lookups=[];});
    await ask('PM of India');
    await page.getByText(/Sample Leader is the current Prime Minister of India/).waitFor();
    await ask('What about usa');
    await page.getByText(usAnswer,{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.lookups.map(x=>x.url)),[profile,usa]);
    if(size==='2B') await snap('usa-2b');
    await button('Auto-search online').click();
    await ask('What about the UK?');
    await page.getByText('Prime Minister of the United Kingdom',{exact:true}).waitFor();
    await button('Search online').waitFor();
    assert.equal(await page.evaluate(()=>window.lookups.length),2);
    await button('Auto-search online').click();
    await button('New chat').click();
    await ask('What about usa');
    await page.getByText(/What would you like to know about the United States/).waitFor();
    assert.equal(await page.evaluate(()=>window.lookups.length),2);
    console.log('Context, private setting and fresh chat passed for '+size);
  }
  assert.deepEqual(errors, []);
} catch(error) {
  for (const p of browser.contexts().flatMap(c=>c.pages())) {
    if (p.url().startsWith('http://127.0.0.1:4173/')) {
      console.error('Last test screen',await p.locator('body').innerText());
      await p.screenshot({path:'ui-checks/failure.png'});
    }
  }
  throw error;
} finally { await browser.close(); }

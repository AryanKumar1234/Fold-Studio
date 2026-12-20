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
      const installed = id==='15' && localStorage.getItem('fold.chat.selected')==='qwen';
      packs[id] = {installed,bytes:installed?total:0,total};
    }
    window.FoldQwen = {
      postMessage(body) {
        const {op,id=''} = JSON.parse(body);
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
        if (op==='chat') send({event:'answer',text:'Response '+id});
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
    await button('Install Qwen '+size).waitFor();
    if (id==='15') await snap('models');
    await button('Install Qwen '+size).click();
    await button('Pause Qwen '+size).click();
    if (id==='4') await snap('paused');
    await button('Resume Qwen '+size).click();
    await page.getByText('Qwen Chat '+size+' · Offline',{exact:true}).waitFor();
    await editor.fill('Hello');
    await button('Send message').click();
    await page.getByText('Response '+id,{exact:true}).waitFor();
    console.log('Install, pause, resume and chat passed for',size);
  }
  await picker.click();
  await button('Use Qwen 2B').click();
  await page.getByText('Response 2',{exact:true}).waitFor();
  assert.equal(await page.getByText('Response 4',{exact:true}).count(),0);
  await picker.click();
  await button('Remove Qwen 3B').click();
  await button('Remove').click();
  await button('Install Qwen 3B').waitFor();
  await button('Active Qwen 2B').waitFor();
  await page.evaluate(()=>localStorage.setItem('fold.chat.selected','qwen'));
  await page.reload();
  await page.getByText('Qwen Chat 1.5B · Offline',{exact:true}).waitFor();
  console.log('Isolated histories, removal and v1.4 preference passed with scripted transport');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

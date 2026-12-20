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
    window.FoldQwen = {
      postMessage(body) {
        const req = JSON.parse(body);
        const send = change => setTimeout(()=>this.onmessage({data:JSON.stringify({
          event:'state',phase:'idle',bytes:0,total:1117320736,installed:false,error:'',...change
        })}),5);
        if (req.op==='status') send({});
        if (req.op==='install') {
          if (!this.paused) send({phase:'download',bytes:10000000});
          else send({installed:true,bytes:1117320736});
        }
        if (req.op==='stop') { this.paused=true; send({bytes:10000000}); }
        if (req.op==='chat') send({installed:true,event:'answer',text:'Bridge response received'});
        if (req.op==='remove') send({});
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
  await page.getByRole('button',{name:/Install Qwen Chat/}).click();
  await snap('models');
  await page.getByRole('button',{name:'Install Qwen',exact:true}).click();
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Resume download'}).click();
  await page.getByText('Qwen Chat 1.5B · Offline',{exact:true}).waitFor();
  await page.getByLabel('Message input').fill('Hello');
  await page.getByLabel('Send message').click();
  await page.getByText('Bridge response received').waitFor();
  await picker.click();
  await page.getByText('Remove model',{exact:true}).click();
  await page.getByText('Confirm removal from this phone').click();
  await page.getByRole('button',{name:'Install Qwen',exact:true}).waitFor();
  console.log('Model picker and install, pause, resume, chat, remove UI passed with scripted transport');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

// Run from an isolated directory containing playwright-core after the web build.
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage({viewport:{width:360,height:740}, serviceWorkers:'block'});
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
  await page.getByRole('tab',{name:'Local Model'}).click({timeout:10000});
  await page.context().setOffline(true);
  for (const [index,temp] of [0.25,1.50].entries()) {
    const slider = page.locator('#chat-temp');
    if (temp===1.5) await slider.press('End');
    assert.equal(Number(await slider.inputValue()), temp);
    await page.getByLabel('Message input').fill('Hi');
    await page.getByRole('button',{name:'Send message',exact:true}).click();
    await page.getByText("Hi! I'm Fold. What would you like to learn today?",{exact:true}).nth(index).waitFor({timeout:10000});
    console.log('Offline greeting verified at temperature', temp);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fixtures=require('./auth-fixture.cjs');
let browser;
before(async()=>{browser=await chromium.launch();});
after(async()=>{await browser?.close();});

test('OpenRouter provider metadata enables the recommendation request',async()=>{
  const f=fixtures.create(),context=await browser.newContext(),page=await context.newPage();
  try{
    await context.route('**/api/provider',route=>route.fulfill({json:{provider:'openrouter'}}));
    await context.route('**/api/recommend',route=>route.fulfill({status:400,json:{error:'invalid_request'}}));
    await page.goto(f.base);
    await page.waitForFunction(()=>window.WeekendApp);
    await page.locator('nav [data-go=recs]').click();
    await page.waitForFunction(()=>!document.getElementById('ai-request').disabled);
    assert.equal(await page.locator('#ai-request').isEnabled(),true);
  }finally{await context.close();}
});

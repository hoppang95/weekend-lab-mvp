'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fixtures=require('./auth-fixture.cjs');
let browser;
before(async()=>{browser=await chromium.launch();});
after(async()=>{await browser?.close();});

test('anonymous visitor opens the application without a login form or authentication overlay',async()=>{
  const f=fixtures.create(),context=await browser.newContext(),page=await context.newPage();
  try{
    await page.goto(f.base);
    await page.waitForFunction(()=>window.WeekendApp);
    assert.equal(await page.locator('input[autocomplete="current-password"]').count(),0);
    assert.equal(await page.locator('#auth-pending').count(),0);
    assert.equal(await page.locator('#home').isVisible(),true);
  }finally{await context.close();}
});

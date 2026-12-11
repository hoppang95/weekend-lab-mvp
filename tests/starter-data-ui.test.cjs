'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fixtures=require('./auth-fixture.cjs');
let browser;
before(async()=>{browser=await chromium.launch();});
after(async()=>{await browser?.close();});

test('first visit installs a complete starter result without replacing existing data',async()=>{
  const f=fixtures.create(),context=await browser.newContext(),page=await context.newPage();
  try{
    await context.route('**/api/provider',route=>route.fulfill({json:{provider:'openrouter'}}));
    await page.goto(f.base);
    await page.waitForFunction(()=>window.WeekendApp);
    await page.waitForFunction(()=>localStorage.getItem('weekend-ai-cache')!==null);
    const state=await page.evaluate(()=>({records:JSON.parse(localStorage.records),plans:JSON.parse(localStorage['weekend-plans']),cache:JSON.parse(localStorage['weekend-ai-cache'])}));
    assert.equal(state.records.demoState,'installed');
    assert.equal(state.records.records.length,7);
    assert.ok(state.plans.some(plan=>plan.guideVersion===1));
    assert.ok(state.plans.some(plan=>plan.mission?.missionId==='easy-apple'&&plan.outcome));
    assert.equal(state.cache.provider,'openrouter');
    assert.equal(state.cache.result.a.length,3);
    assert.equal(state.cache.result.b.length,3);
    await page.locator('nav [data-go=recs]').click();
    await page.locator('#ai-a h3').first().waitFor();
    await page.locator('nav [data-go=plans]').click();
    await page.locator('[data-saved-tab="missions"]').click();
    assert.equal(await page.getByText('사과 하나 그리기',{exact:true}).count()>0,true);
  }finally{await context.close();}
});

test('empty first-visit storage receives starter data',async()=>{
  const f=fixtures.create(),context=await browser.newContext(),page=await context.newPage();
  try{
    await page.addInitScript(()=>{localStorage.setItem('records',JSON.stringify({records:[],demoState:null}));localStorage.setItem('weekend-plans','[]');});
    await context.route('**/api/provider',route=>route.fulfill({json:{provider:'openrouter'}}));
    await page.goto(f.base);
    await page.waitForFunction(()=>window.WeekendApp);
    await page.waitForFunction(()=>JSON.parse(localStorage.records).records.length===7);
    assert.equal(JSON.parse(await page.evaluate(()=>localStorage.records)).demoState,'installed');
  }finally{await context.close();}
});

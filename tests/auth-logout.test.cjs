'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fixtures=require('./auth-fixture.cjs');
let browser;
before(async()=>{browser=await chromium.launch();});
after(async()=>{await browser?.close();});
async function ready(width=390){
  const f=fixtures.create(),context=await f.context(browser,{viewport:{width,height:844}}),page=await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(f.base);
  await page.waitForFunction(()=>window.WeekendAuth&&!document.documentElement.classList.contains('auth-pending'));
  return {f,context,page};
}
for(const event of ['focus','pageshow','validate'])test(`validation started AFTER logout (${event}) cannot reactivate UI or AI`,async()=>{
  const {f,context,page}=await ready();
  let release;const gate=new Promise(r=>release=r);let aiCalls=0;
  try{
    await context.route('**/api/auth/logout',async route=>{await gate;await route.fulfill({json:{authenticated:false}}).catch(()=>{});});
    await context.route(/\/api\/(recommend|missions)$/,route=>{aiCalls++;return route.abort();});
    await page.evaluate(()=>{WeekendAuth.logout();});
    assert.equal((await (await context.request.get(f.base+'/api/auth/session')).json()).authenticated,true);
    await page.evaluate(async event=>{
      if(event==='validate')await WeekendAuth.validate();
      else {dispatchEvent(new Event(event));await WeekendAuth.validate();}
    },event);
    assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('auth-pending')),true);
    assert.equal(await page.getByRole('button',{name:'로그아웃',exact:true}).isVisible(),false);
    assert.equal(await page.evaluate(async()=>{try{await WeekendAuth.request('/api/recommend',{method:'POST'});return false;}catch{return true;}}),true);
    assert.equal(aiCalls,0);
  }finally{release();await context.close();}
});
for(const mode of ['http500','network'])for(const width of [320,390])test(`failed logout ${mode} at ${width} stays locked across tabs/reload/back and explicitly retries`,async()=>{
  const {f,context,page}=await ready(width);let aiCalls=0,logoutCalls=0;
  try{
    const other=await context.newPage();await other.goto(f.base);
    await other.waitForFunction(()=>window.WeekendAuth&&!document.documentElement.classList.contains('auth-pending'));
    await page.evaluate(()=>{
      localStorage.setItem('records','[{"id":"logout-preserved"}]');
      localStorage.setItem('weekend-mission-catalogs','{"preserved":true}');
    });
    const snapshot=await page.evaluate(()=>({records:localStorage.getItem('records'),catalogs:localStorage.getItem('weekend-mission-catalogs')}));
    await context.route(/\/api\/(recommend|missions)$/,route=>{aiCalls++;return route.abort();});
    await context.route('**/api/auth/logout',route=>{logoutCalls++;return mode==='http500'?route.fulfill({status:500,json:{error:'synthetic failure'}}):route.abort('failed');});
    let navigations=0;page.on('framenavigated',()=>navigations++);
    await page.getByRole('button',{name:'로그아웃',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'로그아웃하지 못했어요'}).waitFor();
    assert.equal(navigations,0,'failed logout must not navigate as if complete');
    assert.equal(page.url(),f.base+'/');
    assert.equal((await (await context.request.get(f.base+'/api/auth/session')).json()).authenticated,true);
    await other.getByRole('button',{name:'로그아웃 다시 시도',exact:true}).waitFor();
    await page.evaluate(async()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('pageshow'));await WeekendAuth.validate();});
    await page.reload();await page.getByRole('button',{name:'로그아웃 다시 시도',exact:true}).waitFor();
    await page.goto(f.base+'/#weekly');await page.goBack();
    const retry=page.getByRole('button',{name:'로그아웃 다시 시도',exact:true});await retry.waitFor();
    assert.equal(await page.getByRole('button',{name:'로그아웃',exact:true}).isVisible(),false);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const box=await retry.boundingBox();assert.ok(box.height>=44&&box.x>=0&&box.x+box.width<=width);
    await retry.focus();assert.equal(await retry.evaluate(el=>el===document.activeElement),true);
    assert.equal(await page.evaluate(async()=>{try{await WeekendAuth.request('/api/missions',{method:'POST'});return false;}catch{return true;}}),true);
    assert.equal(logoutCalls,1);assert.equal(aiCalls,0);
    await context.unroute('**/api/auth/logout');
    await retry.click();
    await page.getByRole('button',{name:'로그인',exact:true}).waitFor();
    await other.getByRole('button',{name:'로그인',exact:true}).waitFor();
    assert.equal((await (await context.request.get(f.base+'/api/auth/session')).json()).authenticated,false);
    assert.deepEqual(await page.evaluate(()=>({records:localStorage.getItem('records'),catalogs:localStorage.getItem('weekend-mission-catalogs')})),snapshot);
    assert.equal(aiCalls,0);
    await page.getByLabel('아이디').fill('test010');await page.getByLabel('비밀번호').fill(f.password);await page.getByRole('button',{name:'로그인',exact:true}).click();
    await page.getByRole('button',{name:'로그아웃',exact:true}).waitFor();
    assert.equal(aiCalls,0);
  }finally{await context.close();}
});

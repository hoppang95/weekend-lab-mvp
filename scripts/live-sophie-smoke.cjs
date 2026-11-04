// Opt-in live smoke test; never run as part of the offline test suite.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const context = await browser.newContext({timezoneId:'Asia/Seoul'});
    const page = await context.newPage();
    const calls = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/api/recommend') calls.push(request.method());
    });
    await page.addInitScript(() => {
      localStorage.setItem('records',JSON.stringify({records:[{
        d:'2026-10-28',n:'합성 테스트: 종이접기',moods:['뿌듯함'],rating:'새롭고 좋았음'
      }],demoState:'cleared'}));
      localStorage.setItem('weekend-plans','[]');
    });
    await page.goto(process.env.WEEKEND_URL || 'http://127.0.0.1:8011/');
    await page.getByRole('button',{name:'주말 취미 추천',exact:true}).click();
    await page.locator('#ai-disclosure').getByText(/Hermes Agent의 Sophie/).waitFor();
    assert.equal(calls.length,0,'loading recommendations must not send a journal');
    await page.locator('#a button.accent').first().click();
    assert.equal(calls.length,0,'local choices must not contact Sophie');
    await page.locator('#back').click();
    await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();
    try {
      await page.locator('#ai-a h3').first().waitFor({timeout:75000});
    } catch (error) {
      throw new Error('Live Sophie recommendation failed: '+await page.locator('#ai-error').innerText(),{cause:error});
    }
    assert.equal(calls.length,1);
    assert.equal(await page.locator('#ai-a h3').count(),3);
    assert.equal(await page.locator('#ai-b h3').count(),3);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('weekend-ai-cache')).provider),'sophie');
    await page.locator('#ai-a button.accent').first().click();
    assert.equal(await page.locator('#ai-choices-list button').count(),3);
    assert.match(await page.locator('#ai-choices').innerText(),/내 마음대로 할게요/);
    console.log('live_sophie_smoke=passed provider=sophie ai_calls=1 topics=3+3 choices=3+1');
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error);process.exitCode=1; });

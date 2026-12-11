const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
let browser;
before(async()=>{browser=await chromium.launch({headless:true});});
after(async()=>{await browser?.close();});
const base=require('./auth-fixture.cjs').base;
const actual={d:'2026-10-28',n:'서점 방문',moods:['호기심'],rating:'새롭고 좋았음'};
const demo={d:'2026-10-27',n:'가짜 예시',moods:['편안함'],rating:'가끔 하면 좋음',demo:true};
const completed={id:'p1',activityName:'도자기 만들기',category:'a',recommendedAt:'2026-10-27',outcome:{date:'2026-10-28',review:'친구와 흙을 만지는 시간이 좋았다',moods:['뿌듯함'],rating:'자주 하고 싶음'}};
function guide(activityName){return {activityName,introduction:'작게 시도하며 차이를 느껴보세요.',steps:[{title:'준비하기',description:'안전한 작업 공간에 도구를 놓아요.'},{title:'직접 비교하기',description:'한 번 해보고 느낀 차이를 적어요.'}],materials:['필기도구'],tips:['무리하지 말고 잠깐 쉬어가세요.']};}
function item(name){const variants=[`${name} 손으로 해보기`,`${name} 천천히 해보기`,`${name} 색다르게 해보기`];return {hobbyKey:name,variantHobbyKeys:[name,name,name],name,description:'작은 활동',reason:'기록에서 좋아한 경험과 연결',variants,guides:variants.map(guide)};}
function result(){return {policyVersion:3,summary:'손으로 만드는 활동을 좋아함',a:[item('도자기'),item('책방'),item('산책')],b:[item('댄스'),item('식물'),item('그림')],usage:{input_tokens:321,output_tokens:123}};}
async function setup({records=[actual,demo],plans=[completed],response=result(),handler,provider=()=> 'openai'}={}){
 const context=await require('./auth-fixture.cjs').context(browser,{viewport:{width:1280,height:900},timezoneId:'Asia/Seoul'}),page=await context.newPage(),requests=[];
 page.setDefaultTimeout(2500);
 await page.addInitScript(({records,plans})=>{if(!sessionStorage.aiSeeded){localStorage.setItem('records',JSON.stringify({records,demoState:'cleared'}));localStorage.setItem('weekend-plans',JSON.stringify(plans));sessionStorage.aiSeeded='1';}}, {records,plans});
 await page.clock.install({time:new Date('2026-10-29T09:00:00+09:00')});
 await page.route('**/api/provider',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({provider:provider()})}));
 await page.route('**/api/recommend',async route=>{const body=route.request().postDataJSON();requests.push(body);if(handler)return handler(route,body);await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(response)});});
 await page.goto(base,{waitUntil:'load',timeout:10000});return {page,context,requests};
}
async function openAI(page){await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();}

test('provider timeout explains delayed generation without automatically retrying or saving',async()=>{const{page,context,requests}=await setup({handler:route=>route.fulfill({status:504,contentType:'application/json',body:JSON.stringify({error:'provider_timeout'})})});try{await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.waitForFunction(()=>document.getElementById('ai-error').textContent.includes('시간'));assert.match(await page.locator('#ai-error').innerText(),/자동으로 재요청하지/);assert.equal(requests.length,1);assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);}finally{await context.close()}});
test('output truncation explains failure, preserves saved state and allows manual recovery',async()=>{
 let truncate=true;
 const {page,context,requests}=await setup({handler:route=>route.fulfill({status:truncate?502:200,contentType:'application/json',body:JSON.stringify(truncate?{error:'provider_output_limit'}:result())})});
 try{
  const before=await page.evaluate(()=>({records:localStorage.records,plans:localStorage['weekend-plans']}));
  await page.locator('nav [data-go=recs]').click();
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('ai-error').textContent.includes('출력 한도'));
  assert.match(await page.locator('#ai-error').innerText(),/자동으로 재요청하지/);
  assert.equal(requests.length,1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
  assert.deepEqual(await page.evaluate(()=>({records:localStorage.records,plans:localStorage['weekend-plans']})),before);
  assert.equal(await page.locator('#ai-request').isEnabled(),true);
  truncate=false;
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();
  await page.locator('#ai-a h3').first().waitFor();
  const cache=await page.evaluate(()=>localStorage['weekend-ai-cache']);
  truncate=true;
  await page.getByRole('button',{name:'새 추천 만들기',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('ai-error').textContent.includes('출력 한도'));
  assert.equal(await page.evaluate(()=>localStorage['weekend-ai-cache']),cache);
  assert.equal(requests.length,3);
 }finally{await context.close();}
});

test('editing a completed activity keeps the original saved guide identity after reload',async()=>{
 const name='도자기 손으로 해보기',original=guide(name);const {page,context}=await setup({records:[],plans:[{id:'stable-guide',activityName:name,hobbyKey:'도예',category:'a',recommendedAt:'2026-10-28',outcome:null,guideVersion:1,guide:original}]});try{await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'해봤어요',exact:true}).click();await page.locator('#note').fill('작은 접시를 만들었다');await page.getByLabel('좋았어요',{exact:true}).check();await page.locator('#record-submit').click();await page.locator('#weekly').waitFor({state:'visible'});await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'가이드 보기',exact:true}).click();await page.locator('#guide-content').waitFor({state:'visible'});await page.reload();await page.locator('#guide-content').waitFor({state:'visible'});const p=await page.evaluate(()=>JSON.parse(localStorage['weekend-plans'])[0]);assert.equal(p.id,'stable-guide');assert.equal(p.activityName,'작은 접시를 만들었다');assert.deepEqual(p.guide,original);assert.equal(await page.locator('#chosen-title').innerText(),name);}finally{await context.close();}
});
test('explicit guide save upgrades an existing pending legacy plan preserving ID and unknown metadata',async()=>{
 const name='도자기 손으로 해보기',old={id:'legacy-id',activityName:name,hobbyKey:'도예',category:'b',recommendedAt:'2026-10-20',outcome:null,unknown:{keep:true}};const {page,context}=await setup({records:[],plans:[old]});try{await openAI(page);await page.locator('#ai-a .hobby-card:visible button').click();await page.locator('#ai-choices-list .hobby-card:visible button').click();await page.locator('#guide-save').click();const saved=await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']));assert.equal(saved.length,1);assert.equal(saved[0].id,'legacy-id');assert.deepEqual(saved[0].unknown,{keep:true});assert.equal(saved[0].recommendedAt,'2026-10-20');assert.equal(saved[0].category,'b');assert.deepEqual(saved[0].guide,guide(name));await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'가이드 보기',exact:true}).click();await page.reload();await page.locator('#guide-content').waitFor({state:'visible'});}finally{await context.close();}
});
test('guide selection never saves; explicit save is idempotent and reopens exact saved content after reload',async()=>{
 const {page,context,requests}=await setup({records:[],plans:[]});try{
  await openAI(page);await page.getByRole('tab',{name:'새로운 발견',exact:true}).click();await page.getByRole('button',{name:'다음 취미',exact:true}).click();await page.locator('#ai-b .hobby-card:visible button').click();await page.getByRole('button',{name:'다음 활동',exact:true}).click();await page.locator('#ai-choices-list .hobby-card:visible button').click();
  assert.equal(await page.locator('#chosen-title').innerText(),'식물 천천히 해보기');assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);assert.equal(await page.locator('#region, #results').count(),0);assert.match(await page.locator('#guide-content').innerText(),/준비하기|필기도구/);assert.equal(requests.length,1);
  await page.reload();await page.locator('#guide-content').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);
  await page.locator('#guide-save').click();await page.locator('#guide-save').evaluate(e=>e.click());const saved=await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']));assert.equal(saved.length,1);assert.equal(saved[0].guideVersion,1);assert.deepEqual(saved[0].guide,guide('식물 천천히 해보기'));
  await page.locator('#back').click();assert.equal(await page.locator('#ai-choices-list h3:visible').innerText(),'식물 천천히 해보기');await page.locator('#back').click();await page.locator('#ai-b h3:visible').waitFor();assert.equal(await page.locator('#ai-b h3:visible').innerText(),'식물');
  await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'가이드 보기',exact:true}).click();await page.evaluate(()=>localStorage.removeItem('weekend-ai-cache'));await page.reload();await page.locator('#guide-content').waitFor({state:'visible'});assert.equal(await page.locator('#chosen-title').innerText(),'식물 천천히 해보기');assert.match(await page.locator('#guide-content').innerText(),/직접 비교하기/);assert.equal(requests.length,1);await page.locator('#back').click();assert.equal(await page.locator('#plans').isVisible(),true);
 }finally{await context.close();}
});
test('legacy saved guide is unavailable without writes or fabricated steps',async()=>{
 const legacy={...completed,outcome:null,unknown:{keep:true}};const {page,context,requests}=await setup({plans:[legacy]});try{const original=await page.evaluate(()=>localStorage['weekend-plans']);await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'가이드 보기',exact:true}).click();assert.match(await page.locator('#guide-unavailable').innerText(),/제공되지 않았어요/);assert.equal(await page.locator('#guide-content').isVisible(),false);await page.reload();await page.locator('#guide-unavailable').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>localStorage['weekend-plans']),original);assert.equal(requests.length,0);}finally{await context.close();}
});
test('guide text is inert and save rereads concurrent plans, protects corrupt data and retries quota failures',async()=>{
 const response=result(),xss='<img src=x onerror="window.pwned=1">';response.a[0].guides[0].steps[0].description=xss;const {page,context,requests}=await setup({plans:[],response});try{
  await openAI(page);await page.locator('#ai-a .hobby-card:visible button.accent').click();await page.locator('#ai-choices-list .hobby-card:visible button').click();assert.match(await page.locator('#guide-content').innerText(),/<img/);assert.equal(await page.locator('#plan img').count(),0);assert.equal(await page.evaluate(()=>window.pwned),undefined);
  await page.evaluate(()=>localStorage['weekend-plans']='{broken');await page.locator('#guide-save').click();assert.match(await page.locator('#guide-error').innerText(),/읽지 못/);assert.equal(await page.evaluate(()=>localStorage['weekend-plans']),'{broken');assert.equal(await page.locator('#chosen-title').innerText(),'도자기 손으로 해보기');
  await page.evaluate(p=>{localStorage['weekend-plans']=JSON.stringify([p]);window.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='weekend-plans')throw Error('quota');return window.originalSetItem.call(this,k,v);};},{...completed,unknown:'keep'});await page.locator('#guide-save').click();assert.match(await page.locator('#guide-error').innerText(),/저장하지 못/);assert.equal((await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']))).length,1);
  await page.evaluate(()=>Storage.prototype.setItem=window.originalSetItem);await page.locator('#guide-save').click();const saved=await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']));assert.equal(saved.length,2);assert.equal(saved[0].unknown,'keep');assert.equal(saved[1].guide.steps[0].description,xss);assert.equal(requests.length,1);
 }finally{await context.close();}
});
test('latest alias exclusion is checked again on explicit guide save',async()=>{
 const response=result();response.a[0]=item('복싱 입문');const {page,context,requests}=await setup({records:[],plans:[],response});try{await openAI(page);await page.locator('#ai-a .hobby-card:visible button.accent').click();await page.locator('#ai-choices-list .hobby-card:visible button').click();await page.evaluate(()=>{localStorage.records=JSON.stringify([{d:'2026-10-29',n:'권투',hobbyKey:'복싱',feedbackVersion:2,rating:'정말 별로였어요'}]);});await page.locator('#guide-save').click();assert.match(await page.locator('#guide-error').innerText(),/제외/);assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);assert.equal(requests.length,1);}finally{await context.close();}
});

test('browser back and forward retain category topic and activity pager positions without saves',async()=>{
 const {page,context,requests}=await setup({records:[],plans:[]});try{await openAI(page);await page.locator('#tab-b').click();await page.getByRole('button',{name:'다음 취미',exact:true}).click();await page.locator('#ai-b .hobby-card:visible button').click();await page.getByRole('button',{name:'다음 활동',exact:true}).click();await page.locator('#ai-choices-list .hobby-card:visible button').click();await page.goBack();assert.equal(await page.locator('#ai-choices-list h3:visible').innerText(),'식물 천천히 해보기');await page.goBack();await page.locator('#ai-results').waitFor({state:'visible'});assert.equal(await page.locator('#tab-b').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#ai-b h3:visible').innerText(),'식물');await page.goForward();await page.goForward();assert.equal(await page.locator('#chosen-title').innerText(),'식물 천천히 해보기');assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);assert.equal(requests.length,1);}finally{await context.close();}
});

test('phone guide fits 390 and 320 widths and final save clears fixed navigation',async()=>{
 const response=result();response.a[0]=item('차 테이스팅');const g=response.a[0].guides[0];g.introduction='두 가지 차의 향과 맛을 천천히 비교하며 내 취향을 발견해요.';g.steps=[{title:'두 가지 차와 잔을 준비해요',description:'익숙한 차와 처음 마시는 차를 골라 각각의 잔에 담아요. 카페인이나 알레르기가 걱정되면 성분부터 확인해요.'},{title:'마른 찻잎과 우린 차의 향을 비교해요',description:'포장지의 물 온도와 우리는 방법을 따라요. 뜨거운 물에 데지 않도록 주의하고, 한 모금 마시기 전 향을 맡아봐요.'},{title:'내가 느낀 차이를 남겨요',description:'충분히 식힌 차를 조금씩 번갈아 마시며 향, 쓴맛, 뒷맛을 한 단어씩 적어요. 정답보다 내 느낌을 기록해요.'}];g.materials=['종류가 다른 차 두 가지','찻잔 두 개와 따뜻한 물','짧은 메모를 남길 종이와 펜'];g.tips=['차는 적은 양부터 시작해요. 카페인에 민감하다면 무카페인 차를 골라요.','뜨거운 물은 천천히 다루고 충분히 식힌 뒤 마셔요.'];const {page,context,requests}=await setup({records:[],plans:[],response});try{await openAI(page);await page.locator('#ai-a .hobby-card:visible button.accent').click();await page.locator('#ai-choices-list .hobby-card:visible button').click();for(const width of [390,320]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('#guide-save').scrollIntoViewIfNeeded();const button=await page.locator('#guide-save').boundingBox(),nav=await page.locator('.bottom-nav').boundingBox();assert.ok(button.y+button.height<=nav.y,'save clears fixed menu');await page.screenshot({path:`/home/user/.hermes/profiles/dev/cache/scratch/weekend-guide-${width}.png`,fullPage:true});}assert.equal(requests.length,1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);}finally{await context.close();}
});

test('opening recommendations after saved guide restores new topic rather than old saved identity',async()=>{
 const {page,context,requests}=await setup({records:[],plans:[{...completed,outcome:null}]});try{await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'가이드 보기',exact:true}).click();await openAI(page);await page.locator('#ai-a .hobby-card:visible button.accent').click();await page.reload();await page.locator('#ai-choices').waitFor({state:'visible'});assert.equal(await page.locator('#ai-choice-topic').innerText(),'도자기');await page.locator('#ai-choices-list .hobby-card:visible button').click();assert.equal(await page.locator('#chosen-title').innerText(),'도자기 손으로 해보기');assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),1);assert.equal(requests.length,1);}finally{await context.close();}
});

test('version three rejects missing mismatched and malformed guides before caching',async()=>{
 for(const mutate of [t=>delete t.guides,t=>t.guides[0].activityName='다른 활동',t=>t.guides[0].steps=[],t=>t.guides[0].materials=[''],t=>t.guides[0].tips=['x'.repeat(301)]]){
  const response=result();mutate(response.a[0]);const {page,context}=await setup({response});try{
   await page.locator('nav [data-go=recs]').click();await page.locator('#ai-request').click();await page.locator('#ai-error').getByText(/응답.*확인/).waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
  }finally{await context.close();}
 }
});
test('legacy policy cache stays untouched and explicitly asks for new guides',async()=>{
 const {page,context,requests}=await setup();try{await openAI(page);await page.evaluate(()=>{const c=JSON.parse(localStorage['weekend-ai-cache']);c.policyVersion=2;for(const t of [...c.result.a,...c.result.b])delete t.guides;localStorage['weekend-ai-cache']=JSON.stringify(c);});const before=await page.evaluate(()=>localStorage['weekend-ai-cache']);await page.reload();await page.locator('#ai-error').getByText(/가이드.*새 추천/).waitFor();assert.equal(await page.locator('#ai-results').isVisible(),false);assert.equal(await page.evaluate(()=>localStorage['weekend-ai-cache']),before);assert.equal(requests.length,1);}finally{await context.close();}
});

test('recommendation screen keeps only the AI section; opening it sends no journal',async()=>{
 const {page,context,requests}=await setup();try{
  await page.locator('nav [data-go=recs]').click();
  assert.equal(await page.locator('#recs .ai-panel').count(),1);
  assert.equal(await page.locator('#a, #b, #refresh-a, #refresh-b').count(),0);
  assert.doesNotMatch(await page.locator('#recs').innerText(),/로컬 규칙 기반 활동 아이디어/);
  assert.equal(requests.length,0);
 }finally{await context.close();}
});

test('opt-in first call sends only actual original reviews and reveals 3+1 choices through same journal path',async()=>{
 const {page,context,requests}=await setup();try{
  await page.locator('nav [data-go=recs]').click();assert.equal(requests.length,0);
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();
  assert.equal(requests.length,1);assert.equal(requests[0].mode,'initial');assert.equal(requests[0].entries.length,2);
  assert.ok(requests[0].entries.some(x=>x.review==='친구와 흙을 만지는 시간이 좋았다'));assert.ok(!JSON.stringify(requests[0]).includes('가짜 예시'));
  assert.equal(await page.locator('#ai-a h3').count(),3);assert.equal(await page.locator('#ai-b h3').count(),3);
  await page.locator('#ai-a button.accent').first().click();assert.equal(await page.locator('#ai-choices').isVisible(),true);
  assert.equal(await page.locator('#ai-choices-list .hobby-card button').count(),3);assert.match(await page.locator('#ai-choices').innerText(),/직접 정할게요/);
  await page.locator('#ai-choices-list .hobby-card button').first().click();assert.equal(await page.locator('#plan').isVisible(),true);
  assert.equal(await page.locator('#chosen-title').innerText(),'도자기 손으로 해보기');
  assert.equal(await page.locator('#region-form, #search-links').count(),0);assert.match(await page.locator('#guide-content').innerText(),/준비하기/);await page.locator('#guide-save').click();
  assert.equal(requests.length,1);
  await page.locator('nav [data-go=plans]').click();await page.getByRole('button',{name:'해봤어요',exact:true}).click();await page.locator('#outcome-date').fill('2026-10-28');await page.getByLabel('좋았어요',{exact:true}).check();await page.locator('#record-submit').click();
  assert.equal(await page.locator('#record-list .memory-row').count(),4);assert.match(await page.locator('#record-list').innerText(),/서점 방문/);assert.match(await page.locator('#record-list').innerText(),/도자기 손으로 해보기/);
 }finally{await context.close();}
});

test('Sophie is disclosed before sending and changing providers does not reuse an OpenAI digest',async()=>{
 let active='openai';const {page,context,requests}=await setup({provider:()=>active});try{
  await openAI(page);assert.equal((await page.evaluate(()=>JSON.parse(localStorage.getItem('weekend-ai-cache')))).provider,'openai');
  active='sophie';await page.reload();
  await page.locator('#ai-disclosure').getByText(/Sophie/).waitFor();
  assert.equal(await page.locator('#ai-results').isVisible(),false);assert.equal(requests.length,1);
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();
  assert.equal(requests.length,2);assert.equal(requests[1].mode,'initial');
  assert.ok(requests[1].entries.some(entry=>entry.review==='친구와 흙을 만지는 시간이 좋았다'));
  assert.equal((await page.evaluate(()=>JSON.parse(localStorage.getItem('weekend-ai-cache')))).provider,'sophie');
 }finally{await context.close();}
});

test('custom activity blocks blanks and honestly has no generated guide',async()=>{
 const {page,context}=await setup();try{await openAI(page);await page.getByRole('tab',{name:'새로운 발견',exact:true}).click();await page.locator('#ai-b button.accent').first().click();await page.locator('#ai-custom-form button[type=submit]').click();assert.match(await page.locator('#ai-custom-error').innerText(),/활동명/);assert.equal(await page.locator('#ai-choices').isVisible(),true);
 await page.getByLabel('직접 정한 활동').fill('동네 공연 보러 가기');await page.locator('#ai-custom-form button[type=submit]').click();assert.equal(await page.locator('#chosen-title').innerText(),'동네 공연 보러 가기');assert.match(await page.locator('#guide-unavailable').innerText(),/제공되지 않았어요/);assert.equal(await page.locator('#guide-content').isVisible(),false);await page.locator('#guide-save').click();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('weekend-plans')));assert.equal(stored.at(-1).activityName,'동네 공연 보러 가기');assert.equal(stored.at(-1).recommendedName,'댄스');
 }finally{await context.close();}
});

test('unchanged records reuse cache after reload and explicit regenerate sends digest only',async()=>{
 const {page,context,requests}=await setup();try{await openAI(page);await page.reload();await page.locator('#ai-a h3').first().waitFor();assert.equal(await page.locator('#ai-a h3').count(),3);assert.equal(requests.length,1);
 await page.getByRole('button',{name:'새 추천 만들기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();assert.match(await page.locator('#ai-usage').textContent(),/321/);assert.equal(requests.length,2);assert.equal(requests[1].mode,'refresh');assert.equal(requests[1].digest,'손으로 만드는 활동을 좋아함');assert.ok(!JSON.stringify(requests[1]).includes('친구와 흙을'));
 }finally{await context.close();}
});

test('new entry sends only appended raw text, editing older review forces full rebuild',async()=>{
 const {page,context,requests}=await setup();try{await openAI(page);await page.evaluate(()=>{let r=JSON.parse(localStorage.records);r.records.push({d:'2026-10-29',n:'새 기록',moods:['편안함'],rating:'가끔 하면 좋음'});localStorage.records=JSON.stringify(r);});await page.reload();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();assert.equal(requests[1].mode,'append');assert.equal(requests[1].entries.length,1);assert.equal(requests[1].entries[0].activityName,'새 기록');
 await page.evaluate(()=>{let p=JSON.parse(localStorage.getItem('weekend-plans'));p[0].outcome.review='후기 수정됨';localStorage.setItem('weekend-plans',JSON.stringify(p));});await page.reload();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();assert.equal(requests[2].mode,'initial');assert.ok(requests[2].entries.some(x=>x.review==='후기 수정됨'));
 }finally{await context.close();}
});

test('failure leaves old result, reset clears derived cache, and text remains inert on mobile',async()=>{
 let reject=false;const xss='<img src=x onerror="window.pwned=1">';const payload=result();payload.a[0].name=xss;
 const {page,context,requests}=await setup({response:payload,handler:async(route)=>route.fulfill({status:reject?502:200,contentType:'application/json',body:JSON.stringify(reject?{error:'provider_unavailable'}:payload)})});try{
 await openAI(page);assert.equal(await page.evaluate(()=>window.pwned),undefined);assert.equal(await page.locator('#ai-a img').count(),0);assert.match(await page.locator('#ai-usage').textContent(),/321/);
 reject=true;await page.getByRole('button',{name:'새 추천 만들기',exact:true}).click();await page.locator('#ai-error').getByText(/실패|다시/).waitFor();assert.equal(await page.locator('#ai-a h3').count(),3);
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(!await page.locator('#ai-information').evaluate(e=>e.open))await page.locator('#ai-information > summary').click();await page.getByRole('button',{name:'AI 추천 데이터 지우기',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);assert.equal(requests.length,2);
 }finally{await context.close();}
});

test('rapid repeated clicks start only one in-flight OpenAI request',async()=>{
 let release;const blocked=new Promise(resolve=>{release=resolve;});
 const {page,context,requests}=await setup({handler:async(route)=>{await blocked;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result())});}});
 try{await page.locator('nav [data-go=recs]').click();await page.evaluate(()=>{document.getElementById('ai-request').click();document.getElementById('ai-request').click();});await page.waitForTimeout(250);assert.equal(requests.length,1);release();await page.locator('#ai-a h3').first().waitFor();}
 finally{release();await context.close();}
});

test('records changed during a slow request never cache a stale recommendation',async()=>{
 let release;const blocked=new Promise(resolve=>{release=resolve;});
 const {page,context,requests}=await setup({handler:async(route)=>{await blocked;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result())});}});
 try{await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.waitForTimeout(150);assert.equal(requests.length,1);
  await page.evaluate(()=>{const data=JSON.parse(localStorage.records);data.records[0].n='서점 대신 집에서 쉬기';localStorage.records=JSON.stringify(data);});release();await page.locator('#ai-error').getByText(/기록.*변경|다시/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
 }finally{release();await context.close();}
});

test('corrupt derived AI cache blocks API but can be cleared without touching journal',async()=>{
 const {page,context,requests}=await setup();try{await page.evaluate(()=>localStorage.setItem('weekend-ai-cache','{broken'));await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();assert.equal(requests.length,0);assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),'{broken');
 if(!await page.locator('#ai-information').evaluate(e=>e.open))await page.locator('#ai-information > summary').click();await page.getByRole('button',{name:'AI 추천 데이터 지우기',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);assert.ok((await page.evaluate(()=>localStorage.getItem('records'))).includes('서점 방문'));
 await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();assert.equal(requests.length,1);
 }finally{await context.close();}
});

test('missing key and malformed model result give recoverable errors and never write cache',async()=>{
 let mode='key';const {page,context,requests}=await setup({handler:async(route)=>route.fulfill({status:mode==='key'?503:200,contentType:'application/json',body:JSON.stringify(mode==='key'?{error:'key_missing'}:{summary:'요약',a:[],b:[],usage:{input_tokens:1,output_tokens:1}})})});try{
 await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-error').getByText(/API 키/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
 mode='malformed';await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-error').getByText(/응답.*확인/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);assert.equal(requests.length,2);
 }finally{await context.close();}
});

test('structurally unusable cached result can be reset after clicking AI',async()=>{
 const {page,context,requests}=await setup();try{
  await page.evaluate(()=>localStorage.setItem('weekend-ai-cache',JSON.stringify({version:1,policyVersion:3,exclusionSignature:'[]',digest:'요약',fingerprints:{},result:{a:[null],b:[]},usage:{input_tokens:1,output_tokens:1}})));
  await page.locator('nav [data-go=recs]').click();await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();assert.equal(requests.length,0);
  if(!await page.locator('#ai-information').evaluate(e=>e.open))await page.locator('#ai-information > summary').click();await page.getByRole('button',{name:'AI 추천 데이터 지우기',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
  await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-a h3').first().waitFor();assert.equal(requests.length,1);
 }finally{await context.close();}
});

test('another-tab storage notification hides stale result without requesting AI',async()=>{
 const {page,context,requests}=await setup();try{
  await openAI(page);await page.evaluate(()=>{const plans=JSON.parse(localStorage.getItem('weekend-plans'));plans[0].outcome.review='수정된 후기';localStorage.setItem('weekend-plans',JSON.stringify(plans));window.dispatchEvent(new StorageEvent('storage',{key:'weekend-plans'}));});
  await page.locator('#ai-error').getByText(/전체.*분석/).waitFor();assert.equal(await page.locator('#ai-results').isVisible(),false);assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);assert.equal(requests.length,1);
 }finally{await context.close();}
});

test('another-tab edit removes stale digest before an unsuccessful rebuild',async()=>{
 let fail=false;const {page,context,requests}=await setup({handler:async(route)=>route.fulfill({status:fail?502:200,contentType:'application/json',body:JSON.stringify(fail?{error:'provider_unavailable'}:result())})});try{
  await openAI(page);await page.getByRole('button',{name:'처음 화면',exact:true}).click();
  await page.evaluate(()=>{const plans=JSON.parse(localStorage.getItem('weekend-plans'));plans[0].outcome.review='이제는 싫었던 경험';localStorage.setItem('weekend-plans',JSON.stringify(plans));});
  await page.locator('nav [data-go=recs]').click();await page.locator('#ai-error').getByText(/전체.*분석/).waitFor();assert.equal(await page.locator('#ai-results').isVisible(),false);assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
  fail=true;await page.getByRole('button',{name:'AI 추천받기',exact:true}).click();await page.locator('#ai-error').getByText(/실패/).waitFor();assert.equal(requests.at(-1).mode,'initial');assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);
 }finally{await context.close();}
});

test('lowest latest rating is explicit policy context and both collections filter aliases',async()=>{
 const denied={d:'2026-10-29',n:'복싱 체험',rating:'정말 별로였어요',feedbackVersion:2,hobbyKey:'복싱'};const response=result();response.a[0]=item('복싱 입문');response.b[0].variants[0]='권투 체험';response.b[0].guides[0].activityName='권투 체험';const {page,context,requests}=await setup({records:[denied],plans:[],response});try{await openAI(page);assert.deepEqual(requests[0].excludedHobbies,['복싱']);assert.equal(requests[0].policyVersion,3);assert.equal(await page.locator('#ai-a h3').count(),2);assert.equal(await page.locator('#ai-b h3').count(),2);assert.doesNotMatch(await page.locator('#ai-results').innerText(),/복싱|권투/);await page.locator('#ai-regenerate').click();await page.waitForFunction(()=>document.querySelector('#ai-error').textContent==='');assert.deepEqual(requests[1].excludedHobbies,['복싱']);await page.evaluate(()=>{const value=JSON.parse(localStorage.records);value.records[0].rating='좋았어요';localStorage.records=JSON.stringify(value)});await page.reload();await page.locator('#ai-request').waitFor({state:'visible'});assert.equal(requests.length,2);await page.locator('#ai-request').click();await page.locator('#ai-a h3').first().waitFor();assert.deepEqual(requests[2].excludedHobbies,[]);assert.equal(await page.locator('#ai-a h3').count(),3)}finally{await context.close()}
});
test('a topic chosen before a new lowest rating cannot be saved via stale choices',async()=>{const response=result();response.a[0]=item('복싱 입문');const {page,context}=await setup({records:[],plans:[],response});try{await openAI(page);await page.locator('#ai-a button').first().click();await page.evaluate(()=>{localStorage.records=JSON.stringify({records:[{d:'2026-10-29',n:'권투',rating:'정말 별로였어요',feedbackVersion:2,hobbyKey:'복싱'}],demoState:'cleared'})});await page.locator('#ai-choices-list .hobby-card button').first().click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage['weekend-plans']).length),0);assert.equal(await page.locator('#plan').isVisible(),false)}finally{await context.close()}});

test('normal back navigation cannot restore blacklisted result after cache removal',async()=>{const response=result();response.a[0]=item('복싱 입문');const {page,context}=await setup({records:[],plans:[],response});try{await openAI(page);await page.locator('#ai-a button').first().click();await page.locator('#ai-choices-list .hobby-card button').first().click();await page.locator('#plan').waitFor({state:'visible'});await page.locator('nav [data-go=write]').click();await page.locator('#note').fill('복싱 체험');await page.getByLabel('정말 별로였어요',{exact:true}).check();await page.locator('#record-submit').click();await page.locator('#weekly').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>localStorage.getItem('weekend-ai-cache')),null);await page.goBack();await page.goBack();assert.equal(await page.locator('#plan').isVisible(),false);assert.equal(await page.locator('#recs').isVisible(),true)}finally{await context.close()}});

test('compact hobby pager shows one card, switches category and selects the displayed candidate',async()=>{const {page,context,requests}=await setup();try{await page.setViewportSize({width:390,height:844});await openAI(page);assert.equal(await page.locator('#ai-results .hobby-card:visible').count(),1);assert.equal(await page.locator('#ai-a h3:visible').innerText(),'도자기');assert.equal(await page.locator('#ai-a details[open]').count(),0);await page.getByRole('button',{name:'다음 취미',exact:true}).click();assert.equal(await page.locator('#ai-a h3:visible').innerText(),'책방');assert.match(await page.locator('#ai-a .pager-count').innerText(),/2 \/ 3/);await page.getByRole('tab',{name:'새로운 발견',exact:true}).click();assert.equal(await page.locator('#ai-b h3:visible').innerText(),'댄스');await page.getByRole('button',{name:'다음 취미',exact:true}).click();assert.equal(await page.locator('#ai-b h3:visible').innerText(),'식물');assert.equal(requests.length,1);await page.locator('#ai-b .hobby-card:visible button.accent').click();assert.equal(await page.locator('#ai-choice-topic').innerText(),'식물');assert.equal(await page.locator('#ai-choices-list .hobby-card:visible').count(),1);await page.getByRole('button',{name:'다음 활동',exact:true}).click();assert.equal(await page.locator('#ai-choices-list h3:visible').innerText(),'식물 천천히 해보기');await page.locator('#ai-choices-list .hobby-card:visible button').click();assert.equal(await page.locator('#chosen-title').innerText(),'식물 천천히 해보기');await page.locator('nav [data-go=recs]').click();await page.locator('#ai-b h3:visible').waitFor();assert.equal(await page.locator('#ai-b h3:visible').innerText(),'식물');assert.equal(requests.length,1);await page.screenshot({path:'/home/user/.hermes/profiles/dev/cache/scratch/weekend-compact-hobbies.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)}finally{await context.close()}});

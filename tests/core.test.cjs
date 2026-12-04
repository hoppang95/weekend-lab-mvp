const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=fs.existsSync(require('node:path').join(__dirname,'../core.js'))?require('../core.js'):{};
const record={d:'2026-10-29',n:'독립서점 북토크',moods:['호기심'],rating:'새롭고 좋았음'};
test('local date at midnight and week crossing year use local calendar',()=>{
 assert.equal(C.localDate(new Date(2026,0,1,0,5)),'2026-01-01');
 assert.deepEqual(C.weekDates(new Date(2026,0,1)),['2025-12-29','2025-12-30','2025-12-31','2026-01-01','2026-01-02','2026-01-03','2026-01-04']);
 assert.equal(C.weekDates(new Date(2026,10,1))[0],'2026-10-26');
});
test('validation requires real date, activity, post-activity feelings and explicit rating',()=>{
 assert.equal(C.validateRecord(record),null);
 for(const patch of [{d:'2026-02-30'},{n:'  '},{moods:[]},{moods:['invalid']},{rating:''}]) assert.ok(C.validateRecord({...record,...patch}));
});
test('upsert changes only selected day preserving existing and unknown fields',()=>{
 const old={...record,d:'2026-10-28',extra:'keep'};
 const data=[old,record];
 const next=C.upsertRecord(data,{...record,n:'수정'});
 assert.equal(next.length,2);assert.equal(next.find(x=>x.d===record.d).n,'수정');assert.deepEqual(next[0],old);assert.equal(data[1].n,'독립서점 북토크');
});
test('read legacy key without writing and report corrupt or blocked storage',()=>{
 assert.deepEqual(C.readRecords({getItem:k=>k==='records'?JSON.stringify([record]):null}),{records:[record],error:null});
 for(const raw of ['{','{}','[null]','[{"d":"bad"}]'])assert.ok(C.readRecords({getItem:()=>raw}).error);
 assert.ok(C.readRecords({getItem:()=>{throw Error('blocked')}}).error);
 assert.deepEqual(C.readRecords({getItem:()=>null}),{records:[],error:null});
});
test('legacy empty moods and missing rating are preserved for explicit editing',()=>{
 const legacy={d:'2026-10-28',n:'과거 활동',moods:[]};
 assert.deepEqual(C.readRecords({getItem:()=>JSON.stringify([legacy])}).records,[legacy]);
});
test('save reports quota failures instead of claiming success',()=>{
 assert.equal(C.saveRecords({setItem:()=>{throw Error('quota')}},[record]).ok,false);
 let stored;assert.equal(C.saveRecords({setItem:(k,v)=>{assert.equal(k,'records');stored=v}},[record]).ok,true);assert.deepEqual(JSON.parse(stored),[record]);
});
test('recommendations explain limited data, change alternatives, and exclude disliked activities',()=>{
 const empty=C.recommend([],0);assert.equal(empty.a.length,3);assert.equal(empty.b.length,3);assert.match(empty.a[0].reason,/일반/);
 assert.notDeepEqual(C.recommend([],1).a.map(x=>x.name),empty.a.map(x=>x.name));
 const bad=C.recommend([{...record,rating:'다시 하고 싶지 않음',moods:['불편함']}],0);
 assert.ok(![...bad.a,...bad.b].some(x=>x.name==='독립서점 북토크'));
 const positive=C.recommend([record],0);assert.match(positive.a[0].reason,/호기심|북토크/);
});
test('every local recommendation offers three distinct concrete activities without changing its theme',()=>{
 const C=require('../core.js');for(const topic of [...C.recommend([],0).a,...C.recommend([],0).b,...C.recommend([],1).a,...C.recommend([],1).b]){
  const variants=C.localVariants(topic.name);assert.equal(variants.length,3,topic.name);assert.equal(new Set(variants).size,3);assert.ok(variants.every(name=>name!==topic.name&&name.trim()),topic.name);
 }
 assert.deepEqual(C.localVariants('도자기 원데이 클래스'),['작은 접시 만들기','머그컵 만들기','손으로 그릇 빚기']);assert.deepEqual(C.localVariants('__proto__'),[]);
});
test('search URLs encode region and activity, never fabricate local event details',()=>{
 const links=C.searchLinks('책 & 산책','성북구');
 assert.equal(new URL(links.places).searchParams.get('query'),'성북구 책 & 산책 장소');
 assert.equal(new URL(links.events).searchParams.get('query'),'성북구 책 & 산책 일정');
 assert.equal(new URL(links.guide).searchParams.get('query'),'책 & 산책 초보 가이드');
});
test('week navigation anchors Monday across September and October demo boundaries',()=>{
 assert.equal(C.weekStart('2026-09-01'),'2026-08-31');
 assert.equal(C.weekStart('2026-10-31'),'2026-10-26');
 assert.equal(C.shiftWeek('2026-08-31',1),'2026-09-07');
 assert.equal(C.shiftWeek('2026-10-26',-1),'2026-10-19');
});
test('demo records cover every date from September 1 through October 31 with valid reactions',()=>{
 const demo=C.demoRecords();
 assert.equal(demo.length,61);assert.equal(demo[0].d,'2026-09-01');assert.equal(demo.at(-1).d,'2026-10-31');
 assert.deepEqual(demo.map(x=>x.d),[...demo.map(x=>x.d)].sort());
 assert.equal(new Set(demo.map(x=>x.d)).size,61);
 for(const entry of demo){assert.equal(C.isDemoDate(entry.d),true);assert.equal(C.validateRecord(entry),null);assert.ok(entry.moods.length>=1&&entry.moods.length<=3);}
 assert.equal(C.isDemoDate('2026-08-31'),false);assert.equal(C.isDemoDate('2026-11-01'),false);
 const fresh=C.demoRecords();fresh[0].n='변경';assert.notEqual(C.demoRecords()[0].n,'변경');
});
test('demo records carry explicit provenance rather than relying on their date',()=>{
 assert.ok(C.demoRecords().every(C.isDemoRecord));
 assert.equal(C.isDemoRecord({...record,d:'2026-09-15'}),false);
});
test('install and clear use one records envelope and preserve user records',()=>{
 const db=new Map([['records',JSON.stringify([{...record,d:'2026-08-01'}])]]);const storage={getItem:k=>db.has(k)?db.get(k):null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 assert.deepEqual(C.installDemoData(storage),{ok:true,installed:true,error:null});const installed=JSON.parse(db.get('records'));assert.equal(installed.demoState,'installed');assert.equal(installed.records.length,61);assert.ok(installed.records.every(C.isDemoRecord));
 assert.deepEqual(C.installDemoData(storage),{ok:true,installed:false,error:null});const user={...record,d:'2026-09-15'};C.saveRecords(storage,[...C.readRecords(storage).records,user]);assert.deepEqual(C.clearDemoData(storage),{ok:true,error:null});const cleared=C.readRecords(storage),clearedState=C.readDemoState(storage);assert.equal(clearedState.demoState,'cleared');assert.deepEqual(cleared.records,[user]);assert.deepEqual(C.installDemoData(storage),{ok:true,installed:false,error:null});
});
test('failed install leaves the raw records value unchanged even when recovery writes are unavailable',()=>{
 const db=new Map([['records','legacy']]);const storage={getItem:k=>db.has(k)?db.get(k):null,setItem:()=>{throw Error('blocked');},removeItem:()=>{throw Error('blocked');}};
 const result=C.installDemoData(storage);assert.equal(result.ok,false);assert.equal(db.get('records'),'legacy');
});
const plan=(id,name='독립서점 북토크')=>({id,activityName:name,category:'a',recommendedAt:'2026-10-29',outcome:null});
const outcome={date:'2026-10-29',review:'책 이야기를 나눴다',moods:['호기심'],rating:'새롭고 좋았음'};
test('follow-up plans keep separate stable IDs and edit one outcome without duplicating',()=>{
 const first=C.addPlan([],plan('one'));const second=C.addPlan(first,plan('two','사진 산책'));
 assert.equal(second.length,2);assert.equal(C.addPlan(second,plan('three')).length,2);
 const completed=C.completePlan(second,'one',outcome);assert.deepEqual(completed.find(x=>x.id==='one').outcome,outcome);assert.equal(completed.find(x=>x.id==='two').outcome,null);
 const edited=C.completePlan(completed,'one',{...outcome,date:'2026-10-28',review:'다른 후기'});assert.equal(edited.length,2);assert.equal(edited[0].outcome.date,'2026-10-28');assert.equal(second[0].outcome,null);
});
test('follow-up validation requires a real nonfuture date, review, feeling and rating',()=>{
 assert.equal(C.validateOutcome(outcome,'2026-10-29'),null);
 for(const change of [{date:'2026-10-30'},{date:'2026-02-30'},{review:'  '},{moods:[]},{moods:['없는 기분']},{rating:''}])assert.ok(C.validateOutcome({...outcome,...change},'2026-10-29'));
});
test('follow-up storage protects malformed data and never claims a failed write',()=>{
 const db=new Map();const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 assert.deepEqual(C.readPlans(storage),{plans:[],error:null});assert.equal(C.savePlans(storage,[plan('one')]).ok,true);assert.deepEqual(C.readPlans(storage).plans,[plan('one')]);assert.equal(db.has('records'),false);
 db.set('weekend-plans','{broken');assert.ok(C.readPlans(storage).error);assert.equal(C.savePlans(storage,[plan('two')]).ok,false);assert.equal(db.get('weekend-plans'),'{broken');
 assert.equal(C.savePlans({getItem:()=>null,setItem:()=>{throw Error('quota')}},[plan('one')]).ok,false);
 assert.ok(C.readPlans({getItem:()=>{throw Error('blocked')}}).error);
});
test('completed follow-up affects recommendations, pending choices do not',()=>{
 const base=C.recommend([],0);assert.deepEqual(C.recommend([],0,[plan('one')]),base);
 const negative=C.completePlan([plan('one')],'one',{...outcome,rating:'다시 하고 싶지 않음'});
 assert.ok(![...C.recommend([],0,negative).a,...C.recommend([],0,negative).b].some(x=>x.name==='독립서점 북토크'));
 const positive=C.completePlan([plan('dance','리듬 댄스 입문')],'dance',{...outcome,moods:['즐거움']});
 assert.notDeepEqual(C.recommend([],0,positive).a.map(x=>x.name),base.a.map(x=>x.name));
});
test('future-dated stored outcomes are rejected without overwriting raw storage',()=>{
 const raw=JSON.stringify([{...plan('future'),outcome:{...outcome,date:'2099-01-01'}}]);const storage={getItem:()=>raw,setItem(){throw Error('unexpected write');}};
 assert.ok(C.readPlans(storage).error);assert.equal(C.savePlans(storage,[plan('another')]).ok,false);
});
test('positive completed experience changes suggestions even when example data saturates all mood tags',()=>{
 const demo=C.demoRecords(),positive=C.completePlan([plan('dance','리듬 댄스 입문')],'dance',{...outcome,moods:['즐거움']});
 assert.notDeepEqual(C.recommend(demo,0,positive).a.map(x=>x.name),C.recommend(demo,0).a.map(x=>x.name));
});
test('negative feedback excludes the originally recommended candidate after activity title changes',()=>{
 const changed={...plan('one','다른 춤'),recommendedName:'독립서점 북토크'};
 const negative=C.completePlan([changed],'one',{...outcome,rating:'다시 하고 싶지 않음'});
 assert.ok(![...C.recommend([],0,negative).a,...C.recommend([],0,negative).b].some(x=>x.name==='독립서점 북토크'));
});

test('AI snapshot includes only actual daily and completed experiences with original review',()=>{
 const actual={...record,d:'2026-09-15'},completed={...plan('done','도자기 만들기'),outcome:{...outcome,review:'친구와 갔고 흙을 만지는 시간이 좋았다'}};
 const entries=C.aiEntries([C.demoRecords()[0],actual],[plan('pending'),completed]);
 assert.deepEqual(entries,[
  {key:'daily:2026-09-15',date:'2026-09-15',activityName:'독립서점 북토크',moods:['호기심'],rating:'새롭고 좋았음'},
  {key:'plan:done',date:'2026-10-29',activityName:'도자기 만들기',moods:['호기심'],rating:'새롭고 좋았음',review:'친구와 갔고 흙을 만지는 시간이 좋았다'}
 ]);
});
test('AI change detection sends full, no, or only added records without hiding edits and deletions',async()=>{
 const first=[{key:'daily:1',date:'2026-10-28',activityName:'서점',moods:['호기심'],rating:'새롭고 좋았음'}];
 const initial=await C.aiChanges(null,first,'');assert.equal(initial.mode,'initial');assert.deepEqual(initial.entriesToSend,first);
 const same=await C.aiChanges(initial.fingerprints,first,'요약');assert.equal(same.mode,'refresh');assert.deepEqual(same.entriesToSend,[]);
 const added={key:'plan:new',date:'2026-10-29',activityName:'도자기',review:'흙이 좋았다',moods:['뿌듯함'],rating:'자주 하고 싶음'};
 const append=await C.aiChanges(initial.fingerprints,[...first,added],'요약');assert.equal(append.mode,'append');assert.deepEqual(append.entriesToSend,[added]);
 assert.equal((await C.aiChanges(append.fingerprints,[{...first[0],rating:'다시 하고 싶지 않음'},added],'요약')).mode,'initial');
 assert.equal((await C.aiChanges(append.fingerprints,[added],'요약')).mode,'initial');
 assert.equal((await C.aiChanges(initial.fingerprints,first,'')).mode,'initial');
});
test('AI cache can be read and cleared without mutating journals, and invalid cache is protected',()=>{
 const db=new Map([['records','historic'],['weekend-plans','plans']]);const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const cache={version:1,digest:'서점 좋아함',fingerprints:{'daily:1':'hash'},result:{a:[],b:[]},usage:{input_tokens:42,output_tokens:23}};
 assert.deepEqual(C.readAICache(storage),{cache:null,error:null});assert.equal(C.saveAICache(storage,cache).ok,true);assert.deepEqual(C.readAICache(storage).cache,cache);
 db.set('weekend-ai-cache','{broken');assert.ok(C.readAICache(storage).error);assert.equal(C.saveAICache(storage,cache).ok,false);assert.equal(db.get('weekend-ai-cache'),'{broken');
 assert.equal(C.clearAICache(storage).ok,true);assert.equal(db.has('weekend-ai-cache'),false);assert.equal(db.get('records'),'historic');assert.equal(db.get('weekend-plans'),'plans');
 assert.equal(C.saveAICache({getItem:()=>null,setItem:()=>{throw Error('quota')}},cache).ok,false);
});

test('v2 feedback accepts activity and one satisfaction without forcing feelings',()=>{
 const r={d:'2026-12-01',n:'복싱',feedbackVersion:2,rating:'좋았어요'};
 assert.equal(C.validateRecord(r),null);
 assert.ok(C.validateRecord({...r,rating:''}));
 assert.equal(C.validateOutcome({date:'2026-12-01',feedbackVersion:2,rating:'정말 별로였어요'}),null);
 const plan={id:'new',activityName:'복싱',category:'a',recommendedAt:'2026-12-01',outcome:null};
 const completed=C.completePlan([plan],'new',{date:'2026-12-01',feedbackVersion:2,rating:'좋았어요'});
 assert.equal(completed[0].outcome.rating,'좋았어요');
});

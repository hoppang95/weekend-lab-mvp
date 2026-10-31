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

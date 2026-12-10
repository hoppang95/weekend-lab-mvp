/* Shared by the browser and Node tests. No network or storage side effects on import. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WeekendCore=api;})(globalThis,function(){
 'use strict';
 const moodGroups=[['기분 좋게 남았어요',['즐거움','뿌듯함','충만함','편안함','개운함']],['새로운 자극이 되었어요',['설렘','호기심','신선함','영감받음','활기참','낯설었음']],['나에게는 덜 맞았어요',['지루함','피곤함','아쉬움','부담스러움','불편함']]];
 const moods=moodGroups.flatMap(x=>x[1]);
 const feedbackRatings=['정말 좋았어요','좋았어요','그저 그랬어요','아쉬웠어요','정말 별로였어요'];
 const ratings=['자주 하고 싶음','가끔 하면 좋음','새롭고 좋았음','조금 아쉬움','다시 하고 싶지 않음'];
 function localDate(date=new Date()){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');}
 function dateAtNoon(input){return input instanceof Date?new Date(input.getFullYear(),input.getMonth(),input.getDate(),12):new Date(`${input}T12:00:00`);}
 function weekStart(input=new Date()){const date=dateAtNoon(input);date.setDate(date.getDate()-((date.getDay()+6)%7));return localDate(date);}
 function shiftWeek(start,count){const date=dateAtNoon(start);date.setDate(date.getDate()+Number(count)*7);return localDate(date);}
 function weekDates(date=new Date()){const monday=dateAtNoon(weekStart(date));return Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return localDate(d);});}
 function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;return localDate(new Date(value+'T12:00:00'))===value;}
 function validateRecord(r){if(!r||!validDate(r.d))return '기록 날짜를 확인해 주세요.';if(typeof r.n!=='string'||!r.n.trim())return '오늘 한 활동을 적어 주세요.';if(r.feedbackVersion===2)return feedbackRatings.includes(r.rating)?null:'해보니 어땠는지 하나를 골라 주세요.';if(!Array.isArray(r.moods)||!r.moods.length||r.moods.some(m=>!moods.includes(m)))return '활동 후 기분을 한 개 이상 골라 주세요.';if(!ratings.includes(r.rating))return '이 경험에 대한 평가를 골라 주세요.';return null;}
 function upsertRecord(records,record){return [...records.filter(r=>r.d!==record.d),{...records.find(r=>r.d===record.d),...record}];}
 function validStoredRecords(records){return Array.isArray(records)&&!records.some(r=>!r||!validDate(r.d)||typeof r.n!=='string'||(r.moods!==undefined&&(!Array.isArray(r.moods)||r.moods.some(m=>typeof m!=='string')))||(r.rating!==undefined&&typeof r.rating!=='string'));}
 function unpackRecords(raw){if(raw===null)return {records:[],demoState:null};const parsed=JSON.parse(raw);if(Array.isArray(parsed)){if(!validStoredRecords(parsed))throw Error('invalid');return {records:parsed,demoState:null};}if(!parsed||typeof parsed!=='object'||!validStoredRecords(parsed.records)||!['installed','cleared',null].includes(parsed.demoState??null))throw Error('invalid');return {records:parsed.records,demoState:parsed.demoState??null};}
 function packRecords(records,demoState){return JSON.stringify(demoState?{records,demoState}:records);}
 function readRecords(storage){try{return {records:unpackRecords(storage.getItem('records')).records,error:null};}catch{return {records:[],error:'저장된 기록을 읽지 못했습니다. 원본 보호를 위해 저장을 중단했어요. 브라우저 저장 권한이나 기존 데이터를 확인한 뒤 다시 불러와 주세요.'};}}
 function readDemoState(storage){try{return {demoState:unpackRecords(storage.getItem('records')).demoState,error:null};}catch{return {demoState:null,error:'저장된 기록을 읽지 못했습니다. 원본 보호를 위해 저장을 중단했어요. 브라우저 저장 권한이나 기존 데이터를 확인한 뒤 다시 불러와 주세요.'};}}
 function saveRecords(storage,records){try{const {demoState}=typeof storage.getItem==='function'?unpackRecords(storage.getItem('records')):{demoState:null};storage.setItem('records',packRecords(records,demoState));return {ok:true,error:null};}catch{return {ok:false,error:'저장 공간 또는 브라우저 권한 문제로 저장하지 못했어요. 입력은 그대로 남아 있습니다.'};}}
 const catalog=[['독립서점 북토크','책과 이야기를 통해 새로운 관점을 만나 보세요.',['호기심','충만함','영감받음']],['테마 산책 코스','한 가지 주제를 정해 익숙한 동네를 새롭게 걸어요.',['편안함','개운함','호기심']],['브루잉 체험','향과 맛의 차이를 천천히 살펴보는 시간이에요.',['편안함','호기심','신선함']],['도자기 원데이 클래스','손으로 형태를 빚으며 작은 결과물을 남겨요.',['뿌듯함','충만함','신선함']],['드로잉 다시 시작','주변의 사물 하나를 관찰하고 그려 보세요.',['영감받음','뿌듯함','편안함']],['클라이밍 체험','내 속도로 작은 목표에 도전해 보세요.',['활기참','즐거움','뿌듯함']],['사진 산책','평소 지나치던 색과 모양을 사진으로 모아요.',['호기심','신선함','개운함']],['식물 가꾸기','작은 화분 하나부터 천천히 돌봐 보세요.',['편안함','충만함','뿌듯함']],['리듬 댄스 입문','좋아하는 음악에 맞춰 몸을 움직여 보세요.',['즐거움','활기참','설렘']],['동네 역사 탐방','늘 보던 길에 담긴 이야기를 찾아보세요.',['호기심','신선함','영감받음']],['종이 콜라주','색과 종이를 골라 나만의 장면을 만들어요.',['영감받음','즐거움','편안함']],['가벼운 스트레칭','무리하지 않고 몸을 천천히 풀어 보세요.',['개운함','편안함','활기참']]].map(([name,description,tags])=>({name,description,tags}));
 const localChoices={
  '독립서점 북토크':['관심 주제 북토크 찾아보기','작가와의 대화 찾아보기','친구와 북토크 가보기'],
  '테마 산책 코스':['동네 건축 산책','시장 골목 산책','공원 사진 산책'],
  '브루잉 체험':['핸드드립 입문 체험','원두 향 비교 체험','집에서 커피 내려보기'],
  '도자기 원데이 클래스':['작은 접시 만들기','머그컵 만들기','손으로 그릇 빚기'],
  '드로잉 다시 시작':['동네 풍경 스케치','식물 관찰 드로잉','친구와 짧은 드로잉'],
  '클라이밍 체험':['실내 볼더링 기초 체험','낮은 코스에 도전하기','클라이밍 기본 동작 배우기'],
  '사진 산책':['색을 찾는 동네 사진 산책','건축물 사진 산책','저녁 빛 사진 산책'],
  '식물 가꾸기':['작은 허브 화분 돌보기','씨앗 심고 관찰하기','화분 분갈이 체험하기'],
  '리듬 댄스 입문':['좋아하는 음악으로 리듬 연습','짧은 댄스 입문 수업 찾아보기','친구와 동작 맞춰보기'],
  '동네 역사 탐방':['오래된 건물 살펴보기','동네 박물관 찾아보기','역사 안내판 따라 걷기'],
  '종이 콜라주':['잡지 이미지 콜라주','색종이 장면 만들기','사진으로 엽서 콜라주'],
  '가벼운 스트레칭':['아침 10분 스트레칭','목·어깨 스트레칭','산책 후 다리 스트레칭']
 };
 function localVariants(name){return Object.prototype.hasOwnProperty.call(localChoices,name)?[...localChoices[name]]:[];}
 const demoActivities=['아침 산책으로 동네를 새롭게 걸었다','독립서점에서 마음에 드는 책을 골랐다','처음 가 본 카페에서 천천히 글을 썼다','집에서 드립커피를 내려 마셨다','짧은 드로잉으로 창밖 풍경을 그렸다','가벼운 스트레칭으로 몸을 풀었다','사진을 찍으며 골목길을 걸었다','작은 화분을 손질했다','좋아하는 음악을 들으며 리듬을 따라갔다','동네의 오래된 건물을 찾아봤다','색종이로 작은 콜라주를 만들었다','처음 보는 영화를 감상했다','친구와 새로운 식당에서 대화를 나눴다','도서관에서 관심 있는 분야를 읽었다','저녁에 한강을 따라 천천히 걸었다'];
 function demoRecords(){const start=dateAtNoon('2026-09-01'),end=dateAtNoon('2026-10-31'),data=[];for(let i=0,day=new Date(start);day<=end;i++,day.setDate(day.getDate()+1)){const tags=catalog[i%catalog.length].tags,feelings=tags.slice(0,i%5===0?3:(i%3===0?2:1));data.push({d:localDate(day),n:demoActivities[i%demoActivities.length],moods:feelings,rating:ratings[i%ratings.length],demo:true});}return data;}
 function isDemoRecord(record){return record?.demo===true;}
 function isDemoDate(date){return validDate(date)&&date>='2026-09-01'&&date<='2026-10-31';}
 function installDemoData(storage){try{const current=unpackRecords(storage.getItem('records'));if(['installed','cleared'].includes(current.demoState))return {ok:true,installed:false,error:null};storage.setItem('records',packRecords(demoRecords(),'installed'));return {ok:true,installed:true,error:null};}catch{return {ok:false,installed:false,error:'예시 데이터를 설치하지 못했습니다. 기존 기록은 유지했어요.'};}}
 function clearDemoData(storage){try{const current=unpackRecords(storage.getItem('records'));storage.setItem('records',packRecords(current.records.filter(record=>!isDemoRecord(record)),'cleared'));return {ok:true,error:null};}catch{return {ok:false,error:'예시 데이터를 지우지 못했습니다. 다시 시도해 주세요.'};}}
 function validateOutcome(o,today=localDate()){if(!o||!validDate(o.date)||o.date>today)return '오늘 또는 이전의 실제 경험 날짜를 골라 주세요.';if(o.feedbackVersion===2)return feedbackRatings.includes(o.rating)?null:'해보니 어땠는지 하나를 골라 주세요.';if(typeof o.review!=='string'||!o.review.trim())return '활동 후기를 적어 주세요.';if(!Array.isArray(o.moods)||!o.moods.length||o.moods.some(m=>!moods.includes(m)))return '활동 후 기분을 한 개 이상 골라 주세요.';if(!ratings.includes(o.rating))return '이 경험에 대한 평가를 골라 주세요.';return null;}
 function validPlans(plans){return Array.isArray(plans)&&plans.every(p=>p&&typeof p.id==='string'&&p.id.length>0&&typeof p.activityName==='string'&&p.activityName.trim()&&['a','b'].includes(p.category)&&validDate(p.recommendedAt)&&(p.outcome===null||(!validateOutcome(p.outcome))))&&new Set(plans.map(p=>p.id)).size===plans.length;}
 function unpackPlans(raw){const plans=raw===null?[]:JSON.parse(raw);if(!validPlans(plans))throw Error('invalid plans');return plans;}
 function readPlans(storage){try{return {plans:unpackPlans(storage.getItem('weekend-plans')),error:null};}catch{return {plans:[],error:'추천 활동을 읽지 못했습니다. 원본 보호를 위해 저장을 중단했어요.'};}}
 function savePlans(storage,plans){try{unpackPlans(storage.getItem('weekend-plans'));if(!validPlans(plans))throw Error('invalid plans');storage.setItem('weekend-plans',JSON.stringify(plans));return {ok:true,error:null};}catch{return {ok:false,error:'추천 활동을 저장하지 못했습니다. 기존 내용은 유지했어요.'};}}
 function addPlan(plans,plan){if(!validPlans([...plans,plan]))throw Error('invalid plan');if(plans.some(p=>p.activityName===plan.activityName&&p.outcome===null))return plans;return [...plans,plan];}
 function completePlan(plans,id,outcome){if(validateOutcome(outcome))throw Error('invalid outcome');if(!plans.some(p=>p.id===id))throw Error('unknown plan');return plans.map(p=>p.id===id?{...p,outcome:{...outcome,...(outcome.moods?{moods:[...outcome.moods]}:{})}}:p);}
 function recommend(records,offset=0,plans=[]){const completed=plans.filter(p=>p.outcome).map(p=>({n:p.recommendedName||p.activityName,moods:p.outcome.moods,rating:p.outcome.rating}));const signals=[...records,...completed];const positive=signals.filter(r=>ratings.slice(0,3).includes(r.rating));const liked=new Set(positive.flatMap(r=>r.moods||[]));const completedLiked=new Set(completed.filter(r=>ratings.slice(0,3).includes(r.rating)).flatMap(r=>r.moods||[]));const disliked=signals.filter(r=>r.rating==='다시 하고 싶지 않음');const available=catalog.filter(c=>!disliked.some(r=>r.n.includes(c.name)));const ranked=available.map(c=>({...c,score:c.tags.filter(t=>liked.has(t)).length+3*c.tags.filter(t=>completedLiked.has(t)).length,match:c.tags.find(t=>completedLiked.has(t))||c.tags.find(t=>liked.has(t))})).sort((a,b)=>b.score-a.score);const rotation=(items,count)=>Array.from({length:Math.min(count,items.length)},(_,i)=>items[(i+Math.abs(offset))%items.length]);const split=Math.ceil(ranked.length/2);const build=(list,group)=>rotation(list,3).map(c=>({...c,reason:c.match?`활동 후 '${c.match}'이 남았던 기록과 연결한 ${group} 제안`:'기록이 충분하지 않아 보여드리는 일반 활동 제안'}));return {a:build(ranked.slice(0,split),'비슷한 경험'),b:build(ranked.slice(split),'다른 경험')};}
 function searchLinks(activity,region){const search=q=>'https://search.naver.com/search.naver?query='+encodeURIComponent(q);return {places:search(`${region.trim()} ${activity} 장소`),events:search(`${region.trim()} ${activity} 일정`),guide:search(`${activity} 초보 가이드`)};}
 function aiEntries(records,plans){return [
  ...records.filter(r=>!isDemoRecord(r)).map(r=>({key:`daily:${r.d}`,date:r.d,activityName:r.n,moods:r.moods||[],rating:r.rating||'',...(r.feedbackVersion===2?{feedbackVersion:2,hobbyKey:r.hobbyKey||'',evaluatedAt:r.evaluatedAt||''}:{})})),
  ...plans.filter(p=>p.outcome).map(p=>({key:`plan:${p.id}`,date:p.outcome.date,activityName:p.activityName,moods:p.outcome.moods||[],rating:p.outcome.rating,...(p.outcome.review?{review:p.outcome.review}:{}),...(p.outcome.feedbackVersion===2?{feedbackVersion:2,hobbyKey:p.outcome.hobbyKey??p.hobbyKey??'',evaluatedAt:p.outcome.evaluatedAt||''}:{})}))
 ].sort((a,b)=>a.key.localeCompare(b.key));}
 async function aiChanges(previousFingerprints,entries,digest){const fingerprints={};for(const entry of entries){const bytes=new TextEncoder().encode(JSON.stringify(entry));const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);fingerprints[entry.key]=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
  const old=previousFingerprints||{};const changed=Object.keys(old).some(key=>!fingerprints[key]||fingerprints[key]!==old[key]);
  const mode=!digest||!previousFingerprints||changed?'initial':entries.some(entry=>!old[entry.key])?'append':'refresh';
  return {mode,entriesToSend:mode==='initial'?entries:mode==='append'?entries.filter(entry=>!old[entry.key]):[],fingerprints};}
 const aiCacheKey='weekend-ai-cache';
 function validAICache(cache){return cache&&cache.version===1&&typeof cache.digest==='string'&&cache.digest.length>0&&cache.fingerprints&&typeof cache.fingerprints==='object'&&!Array.isArray(cache.fingerprints)&&Object.values(cache.fingerprints).every(x=>typeof x==='string')&&cache.result&&Array.isArray(cache.result.a)&&Array.isArray(cache.result.b)&&cache.usage&&Number.isSafeInteger(cache.usage.input_tokens)&&Number.isSafeInteger(cache.usage.output_tokens);}
 function readAICache(storage){try{const raw=storage.getItem(aiCacheKey);if(raw===null)return {cache:null,error:null};const cache=JSON.parse(raw);if(!validAICache(cache))throw Error('invalid AI cache');return {cache,error:null};}catch{return {cache:null,error:'AI 추천 데이터를 읽지 못했어요. 원본 보호를 위해 자동으로 덮어쓰지 않습니다. AI 추천 데이터만 지운 뒤 다시 시도해 주세요.'};}}
 function saveAICache(storage,cache){try{if(readAICache(storage).error||!validAICache(cache))throw Error('invalid AI cache');storage.setItem(aiCacheKey,JSON.stringify(cache));return {ok:true,error:null};}catch{return {ok:false,error:'AI 추천 데이터를 저장하지 못했어요. 기존 기록은 그대로 유지됩니다.'};}}
 function clearAICache(storage){try{storage.removeItem(aiCacheKey);return {ok:true,error:null};}catch{return {ok:false,error:'AI 추천 데이터를 지우지 못했어요. 브라우저 저장 권한을 확인해 주세요.'};}}
 function starterGuide(activityName,introduction,steps,materials,tips){return {activityName,introduction,steps:steps.map(([title,description])=>({title,description})),materials,tips};}
 function starterTopic(name,hobbyKey,description,reason,variants,guides){return {name,hobbyKey,description,reason,variants,variantHobbyKeys:variants.map(()=>hobbyKey),guides};}
 function starterResult(){
  const potteryVariants=['작은 접시 빚기','머그컵 만들기','손으로 작은 화병 빚기'];
  const bookstoreVariants=['관심 주제 서가 둘러보기','표지로 책 한 권 고르기','책 속 문장 한 줄 기록하기'];
  const walkVariants=['색을 찾는 산책','골목 사진 산책','공원 소리 산책'];
  const danceVariants=['좋아하는 음악으로 리듬 연습','짧은 안무 따라 하기','친구와 동작 맞춰 보기'];
  const plantVariants=['허브 화분 돌보기','씨앗 심고 관찰하기','작은 화분 분갈이하기'];
  const collageVariants=['잡지 이미지 콜라주','색종이 장면 만들기','사진으로 엽서 콜라주'];
  const guides=(variants,subject)=>variants.map((activity,index)=>starterGuide(activity,`${subject}을(를) 처음 가볍게 경험해 보세요.`,[['준비하기',`${activity}에 필요한 간단한 도구와 편한 공간을 준비해요.`],['직접 해보기',`처음에는 20분 안팎으로 ${activity}을(를) 해 보고 인상 깊은 점을 남겨요.`]],index===0?['메모장','편한 복장']:['메모장','평소 쓰는 도구'],['완성도보다 처음 느낀 점을 기록해요.','불편하거나 피곤하면 쉬어가요.']));
  return {a:[
   starterTopic('도자기','도예','손으로 형태를 빚으며 차분히 몰입해 보는 활동이에요.','손으로 만들고 결과를 남기는 경험과 연결했어요.',potteryVariants,guides(potteryVariants,'흙의 질감')),
   starterTopic('책방 탐방','독서','관심 있는 주제를 따라 낯선 책과 이야기를 만나는 활동이에요.','새로운 관점을 만나는 기록과 연결했어요.',bookstoreVariants,guides(bookstoreVariants,'책방')),
   starterTopic('테마 산책','산책','익숙한 동네를 새로운 기준으로 관찰하며 걷는 활동이에요.','가볍게 움직이며 기분을 전환한 경험과 연결했어요.',walkVariants,guides(walkVariants,'동네'))
  ],b:[
   starterTopic('리듬 댄스','댄스','음악에 맞춰 몸을 움직이며 에너지를 바꾸는 활동이에요.','조용한 활동과 다른 방식으로 활기를 느껴 볼 수 있어요.',danceVariants,guides(danceVariants,'리듬')),
   starterTopic('식물 가꾸기','식물','작은 생장을 관찰하며 꾸준히 돌보는 활동이에요.','결과를 서두르지 않고 변화를 지켜보는 새로운 경험이에요.',plantVariants,guides(plantVariants,'식물')),
   starterTopic('종이 콜라주','콜라주','색과 이미지를 조합해 한 장의 장면을 만드는 활동이에요.','걷기나 읽기와 다른 시각적 표현을 시도해 볼 수 있어요.',collageVariants,guides(collageVariants,'종이'))
  ]};
 }
 function starterRecords(today=localDate()){const end=dateAtNoon(today),activities=[['동네를 천천히 걸으며 겨울빛을 사진으로 남겼다','산책','좋았어요'],['독립서점에서 관심 있던 에세이를 골랐다','독서','정말 좋았어요'],['집에서 드립커피 향을 비교해 봤다','커피','좋았어요'],['창가의 화분을 정리하고 물을 주었다','식물','그저 그랬어요'],['짧은 스트레칭으로 몸을 가볍게 풀었다','스트레칭','좋았어요'],['좋아하는 음악에 맞춰 리듬을 따라 해 봤다','댄스','좋았어요'],['색종이로 작은 콜라주를 만들었다','콜라주','좋았어요']];return activities.map(([n,hobbyKey,rating],i)=>{const day=new Date(end);day.setDate(day.getDate()-(activities.length-1-i));return {d:localDate(day),n,feedbackVersion:2,rating,hobbyKey,evaluatedAt:new Date(day).toISOString(),demo:true};});}
 function starterPlans(today=localDate(),completedAt=new Date().toISOString()){const result=starterResult(),guide=result.a[0].guides[0];return [
  {id:'starter-saved-pottery',activityName:guide.activityName,hobbyKey:'도예',recommendedName:'도자기',category:'a',recommendedAt:today,outcome:null,guideVersion:1,guide,demo:true},
  {id:'starter-mission-easy-apple',activityName:'사과 하나 그리기',hobbyKey:'드로잉',recommendedName:'드로잉',category:'a',recommendedAt:today,favorite:true,hiddenFromSaved:false,mission:{version:1,catalogVersion:1,hobbyKey:'드로잉',missionId:'easy-apple',difficulty:'easy'},missionCompletedAt:completedAt,outcome:{date:today,feedbackVersion:2,rating:'좋았어요',hobbyKey:'드로잉',evaluatedAt:completedAt}}
 ];}
 function installStarterData(storage,today=localDate(),completedAt=new Date().toISOString()){try{const current=unpackRecords(storage.getItem('records')),rawPlans=storage.getItem('weekend-plans'),rawCache=storage.getItem(aiCacheKey);let existingPlans=[];if(rawPlans!==null){const parsed=JSON.parse(rawPlans);if(!validPlans(parsed))throw Error();existingPlans=parsed;}if(current.demoState!==null||current.records.length||existingPlans.length||rawCache!==null)return {ok:true,installed:false,error:null};const records=starterRecords(today),plans=starterPlans(today,completedAt);if(!validStoredRecords(records)||!validPlans(plans))throw Error();storage.setItem('records',packRecords(records,'installed'));storage.setItem('weekend-plans',JSON.stringify(plans));return {ok:true,installed:true,error:null};}catch{return {ok:false,installed:false,error:'예시 데이터를 설치하지 못했습니다. 기존 기록은 유지했어요.'};}}
 return {moodGroups,moods,ratings,feedbackRatings,localDate,weekStart,shiftWeek,weekDates,validDate,validateRecord,upsertRecord,readRecords,readDemoState,saveRecords,isDemoDate,isDemoRecord,demoRecords,installDemoData,clearDemoData,starterRecords,starterPlans,starterResult,installStarterData,readPlans,savePlans,addPlan,completePlan,validateOutcome,recommend,localVariants,searchLinks,aiEntries,aiChanges,readAICache,saveAICache,clearAICache};
});

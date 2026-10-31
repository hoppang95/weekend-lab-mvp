/* Shared by the browser and Node tests. No network or storage side effects on import. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WeekendCore=api;})(globalThis,function(){
 'use strict';
 const moodGroups=[['기분 좋게 남았어요',['즐거움','뿌듯함','충만함','편안함','개운함']],['새로운 자극이 되었어요',['설렘','호기심','신선함','영감받음','활기참','낯설었음']],['나에게는 덜 맞았어요',['지루함','피곤함','아쉬움','부담스러움','불편함']]];
 const moods=moodGroups.flatMap(x=>x[1]);
 const ratings=['자주 하고 싶음','가끔 하면 좋음','새롭고 좋았음','조금 아쉬움','다시 하고 싶지 않음'];
 function localDate(date=new Date()){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');}
 function weekDates(date=new Date()){const monday=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);monday.setDate(monday.getDate()-((monday.getDay()+6)%7));return Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return localDate(d);});}
 function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;return localDate(new Date(value+'T12:00:00'))===value;}
 function validateRecord(r){if(!r||!validDate(r.d))return '기록 날짜를 확인해 주세요.';if(typeof r.n!=='string'||!r.n.trim())return '오늘 한 활동을 적어 주세요.';if(!Array.isArray(r.moods)||!r.moods.length||r.moods.some(m=>!moods.includes(m)))return '활동 후 기분을 한 개 이상 골라 주세요.';if(!ratings.includes(r.rating))return '이 경험에 대한 평가를 골라 주세요.';return null;}
 function upsertRecord(records,record){return [...records.filter(r=>r.d!==record.d),{...records.find(r=>r.d===record.d),...record}];}
 function readRecords(storage){try{const raw=storage.getItem('records');if(raw===null)return {records:[],error:null};const records=JSON.parse(raw);if(!Array.isArray(records)||records.some(r=>!r||!validDate(r.d)||typeof r.n!=='string'||(r.moods!==undefined&&(!Array.isArray(r.moods)||r.moods.some(m=>typeof m!=='string')))||(r.rating!==undefined&&typeof r.rating!=='string')))throw Error('invalid');return {records,error:null};}catch{return {records:[],error:'저장된 기록을 읽지 못했습니다. 원본 보호를 위해 저장을 중단했어요. 브라우저 저장 권한이나 기존 데이터를 확인한 뒤 다시 불러와 주세요.'};}}
 function saveRecords(storage,records){try{storage.setItem('records',JSON.stringify(records));return {ok:true,error:null};}catch{return {ok:false,error:'저장 공간 또는 브라우저 권한 문제로 저장하지 못했어요. 입력은 그대로 남아 있습니다.'};}}
 const catalog=[
 ['독립서점 북토크','책과 이야기를 통해 새로운 관점을 만나 보세요.',['호기심','충만함','영감받음']],
 ['테마 산책 코스','한 가지 주제를 정해 익숙한 동네를 새롭게 걸어요.',['편안함','개운함','호기심']],
 ['브루잉 체험','향과 맛의 차이를 천천히 살펴보는 시간이에요.',['편안함','호기심','신선함']],
 ['도자기 원데이 클래스','손으로 형태를 빚으며 작은 결과물을 남겨요.',['뿌듯함','충만함','신선함']],
 ['드로잉 다시 시작','주변의 사물 하나를 관찰하고 그려 보세요.',['영감받음','뿌듯함','편안함']],
 ['클라이밍 체험','내 속도로 작은 목표에 도전해 보세요.',['활기참','즐거움','뿌듯함']],
 ['사진 산책','평소 지나치던 색과 모양을 사진으로 모아요.',['호기심','신선함','개운함']],
 ['식물 가꾸기','작은 화분 하나부터 천천히 돌봐 보세요.',['편안함','충만함','뿌듯함']],
 ['리듬 댄스 입문','좋아하는 음악에 맞춰 몸을 움직여 보세요.',['즐거움','활기참','설렘']],
 ['동네 역사 탐방','늘 보던 길에 담긴 이야기를 찾아보세요.',['호기심','신선함','영감받음']],
 ['종이 콜라주','색과 종이를 골라 나만의 장면을 만들어요.',['영감받음','즐거움','편안함']],
 ['가벼운 스트레칭','무리하지 않고 몸을 천천히 풀어 보세요.',['개운함','편안함','활기참']]
 ].map(([name,description,tags])=>({name,description,tags}));
 function recommend(records,offset=0){const positive=records.filter(r=>ratings.slice(0,3).includes(r.rating));const liked=new Set(positive.flatMap(r=>r.moods||[]));const disliked=records.filter(r=>r.rating==='다시 하고 싶지 않음');const available=catalog.filter(c=>!disliked.some(r=>r.n.includes(c.name)));const ranked=available.map(c=>({...c,score:c.tags.filter(t=>liked.has(t)).length,match:c.tags.find(t=>liked.has(t))})).sort((a,b)=>b.score-a.score);const rotation=(items,count)=>Array.from({length:Math.min(count,items.length)},(_,i)=>items[(i+Math.abs(offset))%items.length]);const split=Math.ceil(ranked.length/2);const build=(list,group)=>rotation(list,3).map(c=>({...c,reason:c.match?`활동 후 '${c.match}'이 남았던 기록과 연결한 ${group} 제안`:'기록이 충분하지 않아 보여드리는 일반 활동 제안'}));return {a:build(ranked.slice(0,split),'비슷한 경험'),b:build(ranked.slice(split),'다른 경험')};}
 function searchLinks(activity,region){const search=q=>'https://search.naver.com/search.naver?query='+encodeURIComponent(q);return {places:search(`${region.trim()} ${activity} 장소`),events:search(`${region.trim()} ${activity} 일정`),guide:search(`${activity} 초보 가이드`)};}
 return {moodGroups,moods,ratings,localDate,weekDates,validateRecord,upsertRecord,readRecords,saveRecords,recommend,searchLinks};
});

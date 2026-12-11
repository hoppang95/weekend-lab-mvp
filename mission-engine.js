/* Fixed, versioned tasks. Pure: importing never reads storage or calls AI. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./hobby-policy.js'),require('./mission-catalogs.js'));else root.WeekendMissions=factory(root.WeekendCore,root.WeekendHobbyPolicy,root.WeekendMissionCatalogs);})(globalThis,function(C,P,K){
 'use strict';
 const ids=['easy','medium','hard'],labels=['쉬움','보통','어려움'];
 const tasks=[
 ['easy-apple','사과 하나 그리기','단순한 둥근 형태와 꼭지를 살펴보며 사과를 그려요.',['사과 하나를 눈높이보다 조금 아래에 놓아요.','큰 둥근 모양과 꼭지의 위치부터 가볍게 그려요.','울퉁불퉁한 윤곽을 다듬고 눈에 띄는 특징을 더해요.']],
 ['easy-cup','단순한 컵 그리기','무늬가 없는 컵 하나의 입구와 손잡이를 그려요.',['형태가 단순한 컵을 골라요.','컵의 높이와 너비를 비교하며 큰 모양을 잡아요.','입구의 타원과 손잡이를 더해요.']],
 ['easy-leaf','나뭇잎 한 장 그리기','한 장의 잎에서 윤곽과 굵은 잎맥을 표현해요.',['떨어진 잎이나 집에 있는 잎을 관찰해요.','가운데 잎맥과 바깥 모양을 가볍게 그려요.','큰 잎맥과 가장자리 특징을 더해요.']],
 ['medium-plant','잎이 여러 장인 화분 그리기','겹친 잎의 방향과 크기를 구분하며 화분 전체를 그려요.',['화분과 잎이 차지하는 전체 범위를 정해요.','앞쪽과 뒤쪽 잎을 구분하며 큰 형태를 잡아요.','가려진 선은 덜어내고 잎의 방향과 크기를 조절해요.','화분과 잎의 밝고 어두운 차이를 더해요.']],
 ['medium-objects','겹친 물건 그리기','컵과 책처럼 겹쳐 놓은 물건의 비례와 앞뒤를 표현해요.',['집에 있는 물건 두 개를 일부 겹치게 놓아요.','두 물건의 크기 비율과 위치를 잡아요.','겹쳐서 보이지 않는 부분을 구분해 그려요.']],
 ['medium-cloth','주름진 천 그리기','접힌 천의 굴곡과 그림자를 표현해요.',['천을 자연스럽게 접어 놓아요.','큰 주름과 빛이 닿는 면을 찾아요.','진한 그림자부터 가볍게 쌓아 굴곡을 표현해요.']],
 ['hard-hand','내 손 그리기','손가락의 비례와 관절, 입체감을 함께 표현해요.',['편안한 자세의 손을 관찰해요.','손바닥과 손가락을 큰 덩어리로 나눠요.','관절의 위치와 손가락의 길이를 비교해 다듬어요.','명암과 주름을 더해 입체감을 표현해요.']],
 ['hard-portrait','인물 그리기','얼굴의 비례와 개별적인 특징을 표현해요.',['거울 속 얼굴이나 사용 권한이 있는 사진을 골라요.','얼굴의 방향과 눈·코·입 위치를 잡아요.','큰 명암과 특징을 비교하며 표현해요.']],
 ['hard-street','원근감 있는 거리 그리기','가까운 건물과 먼 건물의 크기, 선의 방향을 표현해요.',['안전한 실내에서 직접 찍은 거리 사진을 골라요.','눈높이와 주요 선의 모이는 방향을 찾아요.','가까운 형태부터 먼 형태까지 비례를 맞춰요.','명암과 세부를 조절해 공간감을 표현해요.']]
 ].map(([id,title,description,steps])=>({id,title,description,steps,materials:['종이','집에 있는 연필','관찰할 대상'],tips:['기존 도구로 시작해도 충분해요.','무리하지 말고 편한 자세로 해보세요.']}));
 const hobby={key:'드로잉',name:'드로잉',version:1,levels:ids.map((id,i)=>({id,label:labels[i],missions:tasks.filter(m=>m.id.startsWith(id+'-'))}))};
 const copy=value=>JSON.parse(JSON.stringify(value));

 function validEarnedAt(at){if(typeof at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(at))return false;const normalized=at.includes('.')?at:at.replace('Z','.000Z');return Number.isFinite(Date.parse(at))&&new Date(at).toISOString()===normalized&&Date.parse(at)<=Date.now();}

 function withCatalogs(catalogs){
  if(!K.validList(catalogs))throw Error('Invalid mission catalogs');
  const hobbies=[copy(hobby),...copy(catalogs)],all=hobbies.flatMap(h=>h.levels.flatMap(l=>l.missions.map(m=>({...m,hobbyKey:h.key,hobbyName:h.name,catalogVersion:h.version,...(h.id?{catalogId:h.id}:{}),difficulty:l.id,difficultyLabel:l.label}))));
  const catalog=()=>copy(hobbies),getHobby=key=>copy(hobbies.find(h=>h.key===P.hobbyKey(key))||null),getMission=id=>copy(all.find(m=>m.id===id)||null);
  const validMetadata=v=>{const m=v&&getMission(v.missionId);return !!m&&v.version===1&&v.catalogVersion===m.catalogVersion&&v.hobbyKey===m.hobbyKey&&v.difficulty===m.difficulty&&(m.catalogId?v.catalogId===m.catalogId:!v.catalogId);};
  const missionForPlan=p=>p&&!p.demo&&!p.outcome?.demo&&validMetadata(p.mission)?getMission(p.mission.missionId):null;
  function acceptedAttempts(plans){const seen=new Set(),earned=new Map(),accepted=[];const rows=(Array.isArray(plans)?plans:[]).filter(p=>p&&typeof p.id==='string'&&p.id&&!p.demo&&!p.outcome?.demo&&validMetadata(p.mission)&&p.outcome&&C.validDate(p.outcome.date)&&!C.validateOutcome(p.outcome)&&validEarnedAt(p.missionCompletedAt)).sort((a,b)=>Date.parse(a.missionCompletedAt)-Date.parse(b.missionCompletedAt));for(const p of rows){if(seen.has(p.id))continue;seen.add(p.id);const key=p.mission.hobbyKey,badges=earned.get(key)||new Set(),i=ids.indexOf(p.mission.difficulty);if(i>0&&!badges.has(ids[i-1]))continue;accepted.push(p);badges.add(ids[i]);earned.set(key,badges);}return accepted;}
  function progress(plans){const accepted=acceptedAttempts(plans);return hobbies.flatMap(h=>{const rows=accepted.filter(p=>p.mission.hobbyKey===h.key);if(!rows.length)return [];const badges=[];for(const p of rows)if(!badges.some(b=>b.difficulty===p.mission.difficulty))badges.push({difficulty:p.mission.difficulty,label:labels[ids.indexOf(p.mission.difficulty)],sourcePlanId:p.id,earnedAt:p.missionCompletedAt,activityDate:p.outcome.date});return [{hobbyKey:h.key,hobbyName:h.name,unlockedDifficulty:ids[Math.min(badges.length,2)],badges,completedMissionCount:new Set(rows.map(p=>p.mission.missionId)).size,attemptCount:rows.length}];});}
  const isUnlocked=(plans,id)=>{const m=getMission(id);return !!m&&ids.indexOf(m.difficulty)<=ids.indexOf(progress(plans).find(p=>p.hobbyKey===m.hobbyKey)?.unlockedDifficulty||'easy');};
  return {catalog,getHobby,getMission,validMetadata,missionForPlan,acceptedAttempts,progress,isUnlocked,withCatalogs};
 }
 return withCatalogs([]);
});

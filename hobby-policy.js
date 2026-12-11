/* Pure hobby identity and date-first feedback policy. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./hobby-aliases.json'));else root.WeekendHobbyPolicy=factory();})(globalThis,function(initial){
 'use strict';let aliases=initial||{};
 const normalize=s=>typeof s==='string'?s.normalize('NFKC').toLowerCase().replace(/[\s_\-]+/g,'').trim():'';
 function setAliases(data){aliases=data;}
 function matches(value){const n=normalize(value);return Object.entries(aliases).filter(([key,words])=>[key,...words].some(w=>n.includes(normalize(w)))).map(([key])=>key);}
 function canonicalHobby(value){const found=matches(value);return found.length===1?found[0]:null;}
 function hobbyKey(value){return canonicalHobby(value)||normalize(value);}
 function compareRank(a,b){for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]>b[i]?1:-1;}return 0;}
 function latestHobbyFeedback(records=[],plans=[]){const signals=[...records.filter(r=>!r.demo).map(r=>({...r,date:r.d,sourceKey:'daily:'+r.d})),...plans.filter(p=>p.outcome).map(p=>({...p.outcome,n:p.activityName,hobbyKey:p.outcome.hobbyKey??p.hobbyKey,date:p.outcome.date,sourceKey:'plan:'+p.id}))];const latest=new Map();for(const r of signals){if(r.feedbackVersion!==2)continue;const key=r.hobbyKey?hobbyKey(r.hobbyKey):canonicalHobby(r.n);if(!key)continue;const rank=[r.date,r.evaluatedAt||'',r.sourceKey];const old=latest.get(key);if(!old||compareRank(rank,old.rank)>0)latest.set(key,{hobbyKey:key,rating:r.rating,date:r.date,sourceKey:r.sourceKey,rank});}return [...latest.values()].sort((a,b)=>a.hobbyKey.localeCompare(b.hobbyKey));}
 function excludedHobbies(records,plans){return latestHobbyFeedback(records,plans).filter(r=>r.rating==='정말 별로였어요').map(r=>r.hobbyKey).sort();}
 function isBlocked(topic,excluded){const blocked=new Set(excluded.map(hobbyKey));const values=[topic.hobbyKey,topic.name,...(topic.variantHobbyKeys||[]),...(topic.variants||[])].filter(Boolean);return values.some(v=>blocked.has(hobbyKey(v))||matches(v).some(k=>blocked.has(k))||excluded.some(k=>!canonicalHobby(k)&&normalize(v).includes(normalize(k))));}
 function filterTopics(topics,excluded){return topics.filter(t=>!isBlocked(t,excluded));}
 return {setAliases,canonicalHobby,hobbyKey,latestHobbyFeedback,excludedHobbies,filterTopics,isBlocked};
});

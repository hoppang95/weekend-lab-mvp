/* Pure period summaries; no storage, inference service or mutations. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./hobby-summary-taxonomy.js'));else root.WeekendSummary=factory(root.WeekendCore,root.WeekendSummaryTaxonomy);})(globalThis,function(C,T){
'use strict';
const groups=T.groups;
const ranked=map=>[...map].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ko'));
function summarize(records,plans,period,policy){
 const empty={activityCount:0,activeDays:0,hobbyCount:0,categories:[],frequent:[],positive:[],firstHobbies:[],monthlyCounts:Array(12).fill(0),error:null};
 if(!Array.isArray(records)||!Array.isArray(plans)||!policy||!period||!['month','year'].includes(period.mode)||!Number.isInteger(period.year)||period.year<1||period.year>9999||(period.mode==='month'&&(!Number.isInteger(period.month)||period.month<1||period.month>12))||!C.validDate(period.today))return {...empty,error:'요약에 필요한 기록이나 기간을 확인하지 못했어요.'};
 const classify=key=>T.categoryFor(key)||'미분류';
 const all=[...records.filter(r=>r&&!r.demo).map(r=>({date:r.d,name:r.n,key:r.hobbyKey,rating:r.rating,version:r.feedbackVersion})),...plans.filter(p=>p&&!p.demo&&p.outcome).map(p=>({date:p.outcome.date,name:p.activityName,key:p.outcome.hobbyKey??p.hobbyKey,rating:p.outcome.rating,version:p.outcome.feedbackVersion}))].filter(r=>C.validDate(r.date)&&r.date<=period.today&&typeof r.name==='string'&&r.name.trim());
 const first=new Map();for(const r of all){r.hobby=typeof r.key==='string'?(r.key.trim()?(T.canonicalHobby(r.key)||policy.hobbyKey(r.key)):null):T.canonicalHobby(r.name);if(r.hobby&&(!first.has(r.hobby)||first.get(r.hobby)>r.date))first.set(r.hobby,r.date);}
 const prefix=String(period.year).padStart(4,'0')+(period.mode==='month'?'-'+String(period.month).padStart(2,'0'):'');
 const selected=all.filter(r=>r.date.startsWith(prefix)),cats=new Map(),freq=new Map(),positive=new Map(),dates=new Set();
 for(const r of selected){dates.add(r.date);const cat=r.hobby?classify(r.hobby):'미분류';cats.set(cat,(cats.get(cat)||0)+1);if(r.hobby){freq.set(r.hobby,(freq.get(r.hobby)||0)+1);if(r.version===2&&['정말 좋았어요','좋았어요'].includes(r.rating))positive.set(r.hobby,(positive.get(r.hobby)||0)+1);}empty.monthlyCounts[Number(r.date.slice(5,7))-1]++;}
 return {...empty,activityCount:selected.length,activeDays:dates.size,hobbyCount:freq.size,categories:ranked(cats),frequent:ranked(freq),positive:ranked(positive),firstHobbies:[...first].filter(([,date])=>date.startsWith(prefix)).sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0],'ko')).map(([name])=>name)};
}
return {summarize,groups};
});

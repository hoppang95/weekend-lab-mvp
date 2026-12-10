/* Authentication lifecycle contains no cookie/token access and never replays AI calls. */
(()=>{'use strict';
let epoch=0,active=false,checking=null,terminal=false,loggingOut=null;
const logoutMarker='weekend-auth-logout-pending';
const pending=new Set(),nativeFetch=window.fetch.bind(window),channel=typeof BroadcastChannel==='function'?new BroadcastChannel('weekend-auth'):null;
function hasPendingLogout(){try{return localStorage.getItem(logoutMarker)==='1';}catch{return false;}}
function cover(){document.documentElement.classList.add('auth-pending');let el=document.getElementById('auth-pending');if(!el){el=document.createElement('div');el.id='auth-pending';el.setAttribute('role','status');el.textContent='로그인 상태를 확인하고 있어요…';document.body.append(el);}}
function invalidate(){epoch++;active=false;for(const controller of pending)controller.abort();pending.clear();cover();}
function leave(){terminal=true;invalidate();try{sessionStorage.setItem('weekend-auth-notice','1');}catch{}location.replace('/login.html');}
function unavailable(){terminal=true;invalidate();const el=document.getElementById('auth-pending');el.replaceChildren();const panel=document.createElement('div'),message=document.createElement('p');panel.style.cssText='box-sizing:border-box;width:min(100%,390px);padding:24px;line-height:1.6';message.setAttribute('role','status');message.setAttribute('aria-label','배포 준비 중');message.textContent='배포 준비 중이에요. 잠시 뒤 다시 확인해 주세요.';panel.append(message);el.append(panel);}
function notify(){channel?.postMessage('logout');try{localStorage.setItem('weekend-auth-event',String(Date.now())+Math.random());}catch{}}
function logoutView(failed=false){
  cover();
  const el=document.getElementById('auth-pending');
  el.replaceChildren();
  const panel=document.createElement('div'),message=document.createElement('p');
  panel.style.cssText='box-sizing:border-box;width:min(100%,390px);padding:24px;line-height:1.6';
  message.setAttribute('role',failed?'alert':'status');
  message.textContent=failed?'로그아웃하지 못했어요. 화면은 잠겨 있어요. 연결을 확인한 뒤 다시 시도해 주세요.':'로그아웃하고 있어요…';
  panel.append(message);
  if(failed){
    const retry=document.createElement('button');
    retry.type='button';retry.textContent='로그아웃 다시 시도';retry.onclick=logout;
    retry.style.cssText='min-height:48px;width:100%;padding:12px;border:1px solid #515c37;border-radius:12px;background:#666f45;color:white;font:inherit;cursor:pointer';
    panel.append(retry);
  }
  el.append(panel);
}
function lockLogout(){
  if(!terminal){terminal=true;invalidate();}
  logoutView(!loggingOut);
}
function assertCurrent(value){if(value!==epoch||!active||terminal||hasPendingLogout())throw Error('로그인이 만료되었어요. 다시 로그인해 주세요. 자동으로 재요청하지 않아요.');}
async function request(url,options={}){const generation=epoch;if(!active)await validate();assertCurrent(generation);const controller=new AbortController();if(options.signal){if(options.signal.aborted)controller.abort();else options.signal.addEventListener('abort',()=>controller.abort(),{once:true});}pending.add(controller);try{const response=await nativeFetch(url,{...options,signal:controller.signal});if(response.status===401){notify();leave();throw Error('다시 로그인해 주세요.');}assertCurrent(generation);const parse=response.json.bind(response);response.json=async()=>{const data=await parse();assertCurrent(generation);return data;};return response;}finally{pending.delete(controller);}}
async function validate(){
  // Logout is terminal for this document, even for validation begun AFTER its epoch changed.
  if(hasPendingLogout()){lockLogout();return;}
  if(terminal)return;
  if(checking)return checking;
  const generation=epoch;cover();
  checking=(async()=>{
    try{
      const response=await nativeFetch('/api/auth/session',{cache:'no-store'}),data=await response.json();
      if(hasPendingLogout()){lockLogout();return;}
      if(generation!==epoch||terminal)return;
      if(response.status===503){unavailable();return;}
      if(!response.ok||!data.authenticated){leave();return;}
      active=true;
      document.documentElement.classList.remove('auth-pending');
      document.getElementById('auth-pending')?.remove();
    }catch{if(generation===epoch&&!terminal)leave();}
    finally{checking=null;}
  })();
  return checking;
}
function logout(){
  if(loggingOut)return loggingOut;
  terminal=true;invalidate();
  // Non-secret intent survives reload/back and locks other tabs until revocation is confirmed.
  try{localStorage.setItem(logoutMarker,'1');}catch{}
  channel?.postMessage('logout-pending');
  logoutView();
  loggingOut=(async()=>{
    try{
      const response=await nativeFetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if(!response.ok)throw Error('logout failed');
      const data=await response.json();
      if(data.authenticated!==false)throw Error('logout not confirmed');
      try{localStorage.removeItem(logoutMarker);}catch{}
      notify();
      location.replace('/');
    }catch{logoutView(true);}
    finally{loggingOut=null;}
  })();
  return loggingOut;
}
window.WeekendAuth={get epoch(){return epoch;},assertCurrent,request,logout,validate};
channel?.addEventListener('message',e=>{if(e.data==='logout-pending')lockLogout();else if(e.data==='logout')leave();});
window.addEventListener('storage',e=>{if(e.key===logoutMarker){if(e.newValue==='1')lockLogout();else if(terminal)leave();}else if(e.key==='weekend-auth-event')leave();});
window.addEventListener('pagehide',invalidate);
window.addEventListener('pageshow',()=>validate());
window.addEventListener('focus',()=>validate());
document.addEventListener('DOMContentLoaded',()=>{const button=document.createElement('button');button.id='auth-logout';button.type='button';button.setAttribute('aria-label','로그아웃');button.title='로그아웃';const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','20');icon.setAttribute('height','20');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9');icon.append(path);button.append(icon);button.onclick=logout;button.style.cssText='position:absolute;right:65px;top:50%;transform:translateY(-50%);width:44px;min-width:44px;height:44px;min-height:44px;padding:10px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;flex-shrink:0;border:0;border-radius:10px;color:#515c37;background:transparent;font:12px system-ui;cursor:pointer';const host=document.querySelector('.bar-right');if(host){host.style.position='relative';host.querySelector('.app-tag')?.style.setProperty('visibility','hidden');host.append(button);}validate();});
})();

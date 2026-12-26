'use strict';
// Google Apps Script: only a deployment URL is stored in the public website.
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function mailUrl(){
 const raw=String(window.QA_MAIL_URL||'').trim();
 try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname==='script.google.com'&&/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)&&!u.search&&!u.hash?u.href:null}catch{return null}
}
// Google Content Service supports read-only JSONP for non-sensitive status.
// This confirms server-side send success instead of trusting a no-cors response.
function checkDelivery(url,id,attempt){
 return new Promise(resolve=>{
  const callback='qaMailStatus_'+randomId(),script=document.createElement('script');
  let finished=false;const finish=(state)=>{if(finished)return;finished=true;clearTimeout(timer);script.remove();delete window[callback];resolve(state)};
  window[callback]=data=>{const states=['pending','sent','config','quota','invalid','error'];finish(data?.report_id===id&&states.includes(data.state)?data.state:'pending')};
  const u=new URL(url);u.searchParams.set('report_id',id);u.searchParams.set('attempt_id',attempt);u.searchParams.set('callback',callback);u.searchParams.set('_ts',String(Date.now()));
  const timer=setTimeout(()=>finish('pending'),6000);script.onerror=()=>finish('pending');script.src=u.href;document.head.append(script);
 });
}
async function submitReport(url,id,params){
 // POST is only a delivery request. The actual result comes from the read-only status above.
 const attempt=randomId();
 const before=await checkDelivery(url,id,attempt);
 if(before==='sent')return 'sent';
 const body=new URLSearchParams({report_id:id,attempt_id:attempt,payload:JSON.stringify(params)});
 fetch(url,{method:'POST',mode:'no-cors',credentials:'omit',body,redirect:'follow'}).catch(()=>{});
 for(let i=0;i<12;i++){
  await sleep(i===0?2000:2500);
  const status=await checkDelivery(url,id,attempt);
  if(['sent','config','quota','invalid','error'].includes(status))return status;
 }
 return 'unknown';
}
function getHazardState(url,id){
 return new Promise(resolve=>{
  const cb='qaMailStatus_'+randomId(),s=document.createElement('script');let done=false;
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);s.remove();delete window[cb];resolve(value)};
  window[cb]=data=>finish(data?.report_id===id&&['new','review','resolved'].includes(data.hazard_state)?data.hazard_state:null);
  const u=new URL(url);u.searchParams.set('report_id',id);u.searchParams.set('callback',cb);u.searchParams.set('mode','hazard');u.searchParams.set('_ts',String(Date.now()));
  const timer=setTimeout(()=>finish(null),7000);s.onerror=()=>finish(null);s.src=u.href;document.head.append(s);
 });
}

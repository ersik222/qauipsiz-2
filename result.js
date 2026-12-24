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
document.addEventListener('DOMContentLoaded',()=>{
 const r=trace.read('result');const questions=QA_DATA.questions;
 if(!r?.employee?.name||!Array.isArray(r.answers)||r.answers.length!==questions.length){$id('noResult').hidden=false;return}
 const canvas=$id('signatureCanvas'),ctx=canvas.getContext('2d'),sendBtn=$id('sendReport'),msg=$id('sendMessage');
 let paths=[],pointer=null,currentPath=null,sending=false,signed=Boolean(r.signature),lastMessage=r.sent?'sent':r.deliveryPending?'sendUnknown':'';
 function redraw(){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#143a41';ctx.fillStyle='#143a41';ctx.lineWidth=3.4;ctx.lineCap='round';ctx.lineJoin='round';for(const path of paths){if(!path.length)continue;if(path.length===1){ctx.beginPath();ctx.arc(path[0].x,path[0].y,1.7,0,Math.PI*2);ctx.fill();continue}ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(const p of path.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke()}}
 function point(e){const rect=canvas.getBoundingClientRect();return{x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height}}
 canvas.onpointerdown=e=>{if(r.sent||sending||r.deliveryPending||pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(pointer);if(signed&&!paths.length){r.signature=null;signed=false;ctx.clearRect(0,0,canvas.width,canvas.height)}currentPath=[point(e)];paths.push(currentPath);$id('signHint').hidden=true;redraw()};
 canvas.onpointermove=e=>{if(e.pointerId!==pointer||!currentPath)return;e.preventDefault();currentPath.push(point(e));redraw()};
 function stop(e){if(e.pointerId!==pointer)return;pointer=null;currentPath=null;signed=paths.some(path=>path.length>1&&path.some((p,i)=>i>0&&Math.hypot(p.x-path[0].x,p.y-path[0].y)>5));if(signed){r.signature=canvas.toDataURL('image/png');trace.write('result',r)}else{r.signature=null;trace.write('result',r)}$id('signHint').hidden=signed||paths.length>0;if(lastMessage==='signRequired'){lastMessage='';updateMessage()}}
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
 if(r.signature){const img=new Image();img.onload=()=>{ctx.drawImage(img,0,0,canvas.width,canvas.height);$id('signHint').hidden=true};img.src=r.signature}
 $id('clearSignature').onclick=()=>{if(r.sent||sending||r.deliveryPending)return;paths=[];currentPath=null;pointer=null;signed=false;r.signature=null;ctx.clearRect(0,0,canvas.width,canvas.height);$id('signHint').hidden=false;lastMessage='';trace.write('result',r);updateMessage()};
 function entries(lang){return questions.map((q,i)=>({number:i+1,question:q[lang].question,user:q[lang].answers[r.answers[i]]||t('notDone',lang),correct:q[lang].answers[q.correct],ok:r.answers[i]===q.correct}))}
 function renderReview(){const root=$id('reviewList');root.replaceChildren();for(const e of entries(language)){const item=document.createElement('article');item.className='review-item '+(e.ok?'right':'wrong');const title=document.createElement('h3');title.textContent=e.number+'. '+e.question;const user=document.createElement('p');user.className='user '+(e.ok?'correct':'wrong');user.textContent=(e.ok?'✓ ':'× ')+t('yourAnswer')+': '+e.user;const correct=document.createElement('p');correct.className='correct';correct.textContent='✓ '+t('correctAnswer')+': '+e.correct;item.append(title,user,correct);root.append(item)}}
 function updateMessage(){showMessage(msg,lastMessage?t(lastMessage):'',lastMessage==='sent'?'success':['sendError','sendConfig','sendQuota','sendUnknown','sendInvalid'].includes(lastMessage)?'error':'warning')}
 function render(){text('workerName',r.employee.name);text('department',r.employee.department||t('notSpecified'));text('position',r.employee.position||t('notSpecified'));text('score',r.score+' / '+r.total);text('percent',r.percent+'%');$id('scoreRing').style.setProperty('--pct',r.percent);$id('scoreRing').style.background='conic-gradient('+(r.percent>=80?'var(--accent)':'var(--red)')+' '+r.percent+'%, #e7eeec 0)';text('passStatus',r.percent>=80?t('passed'):t('failed'));$id('passStatus').classList.toggle('fail',r.percent<80);text('date',formatDate(r.completedAt));text('testLang',r.language==='kk'?'Қазақша':'Русский');text('sendReport',r.sent?t('sentAlready'):sending?t('sending'):t('send'));sendBtn.disabled=r.sent||sending;$id('clearSignature').disabled=r.sent||sending||Boolean(r.deliveryPending);canvas.style.pointerEvents=r.sent||sending||r.deliveryPending?'none':'';updateMessage();renderReview()}
 $id('toggleReview').onclick=()=>{const panel=$id('reviewPanel');panel.hidden=!panel.hidden;$id('toggleReview').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)panel.scrollIntoView({behavior:'smooth',block:'start'})};
 $id('closeReview').onclick=()=>{$id('reviewPanel').hidden=true;$id('toggleReview').setAttribute('aria-expanded','false');$id('toggleReview').focus()};
 function asText(lang){return entries(lang).map(e=>e.number+'. '+e.question+'\n'+t('yourAnswer',lang)+': '+e.user+'\n'+t('correctAnswer',lang)+': '+e.correct+'\n'+t('result',lang)+': '+t(e.ok?'correct':'incorrect',lang)).join('\n\n')}
 function fullReport(){const a=r.employee;const meta='Сотрудник: '+a.name+'\nПодразделение: '+(a.department||'Не указано')+'\nДолжность: '+(a.position||'Не указано')+'\nДата завершения: '+formatDate(r.completedAt,'ru')+'\nЯзык теста: '+(r.language==='kk'?'Қазақша':'Русский')+'\nРезультат: '+r.score+'/'+r.total+' ('+r.percent+'%) — '+t(r.percent>=80?'passed':'failed','ru');return meta+'\n\nВОПРОСЫ И ОТВЕТЫ\n\n'+asText('ru')+(r.language==='kk'?'\n\nТЕСТ НА КАЗАХСКОМ ЯЗЫКЕ\n\n'+asText('kk'):'')}
 function download(){
   const report=fullReport();const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>QAUIPSIZ — отчёт</title><style>body{max-width:800px;margin:32px auto;padding:20px;font:15px/1.6 Arial,sans-serif;color:#182b2f}h1{color:#0b7669}pre{font:inherit;white-space:pre-wrap;border-top:1px solid #ccd8d4;padding-top:18px}img{display:block;max-width:100%;width:500px;border:1px solid #dce6e3} @media print{body{margin:0;padding:0}}</style><h1>QAUIPSIZ — отчёт по инструктажу</h1><pre>'+escapeHtml(report)+'</pre><h2>Подпись сотрудника</h2>'+(signed&&r.signature?'<img alt="Подпись" src="'+r.signature+'">':'<p>Подпись не поставлена</p>')+'<p>Статус отправки: '+(r.sent?'отчёт отправлен':'отчёт не отправлен')+'</p></html>';
   downloadFile(html,'QAUIPSIZ_report_'+r.completedAt.slice(0,10)+'.html','text/html;charset=utf-8');
 }
 $id('downloadReport').onclick=download;
 sendBtn.onclick=async()=>{
  if(r.sent||sending)return;if(!signed||!r.signature){lastMessage='signRequired';updateMessage();return}
  const url=mailUrl();if(!url){lastMessage='sendConfig';updateMessage();return}
  // Keep the same ID through retries so that an acknowledged report is not sent twice.
  if(!r.deliveryId)r.deliveryId=randomId();
  r.deliveryPending=true;trace.write('result',r);
  sending=true;lastMessage='';render();
  const params={worker_name:r.employee.name,score:r.score,total:r.total,percent:r.percent,answers:fullReport(),signature:r.signature};
  try{
   const state=await submitReport(url,r.deliveryId,params);
   if(state==='sent'){r.sent=true;r.deliveryPending=false;lastMessage='sent'}
   else if(state==='unknown'){lastMessage='sendUnknown'} 
   else{r.deliveryPending=false;lastMessage=state==='config'?'sendConfig':state==='quota'?'sendQuota':state==='invalid'?'sendInvalid':'sendError'}
  }catch(error){console.error('Google Apps Script confirmation failed',error);lastMessage='sendUnknown'}
  finally{trace.write('result',r);sending=false;render()}
 };
 $id('newTest').onclick=()=>{if(sending)return;if(confirm(t('newConfirm'))){trace.clear();location.href='index.html'}};
 $id('resultView').hidden=false;render();document.addEventListener('qa:language',render)
});

'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 if(activeTest())return;
 const form=$id('instructionForm'),area=$id('department'),person=$id('workerName'),position=$id('position'),check=$id('ackCheckbox'),canvas=$id('signatureCanvas'),ctx=canvas.getContext('2d'),button=$id('confirmAck'),msg=$id('reportMessage');
 const recordKey='instruction_record';
 let record=trace.read(recordKey),sending=false,signature='',strokes=[],pointer=null,current=null,last=record?.sent?'instructionSent':record?'sendingLocked':'';
 let lastKind=record?.sent?'success':'warning';
 function notice(key,kind='warning'){last=key;lastKind=kind;showMessage(msg,key?t(key):'',kind)}
 function guide(){
  const root=$id('instructionSections');root.replaceChildren();
  QA_DATA.instructions[language].forEach(([title,...paras],idx)=>{
   const s=document.createElement('section'),h=document.createElement('h3');s.className='instruction-section';h.textContent=(idx+1)+'. '+title;s.append(h);
   for(const value of paras){const p=document.createElement('p');p.textContent=value;s.append(p)}root.append(s)
  });
 }
 function redraw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.lineWidth=3.4;ctx.strokeStyle='#143a41';ctx.lineCap='round';ctx.lineJoin='round';
  for(const path of strokes){if(path.length<2)continue;ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(const p of path.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke()}
 }
 function clear(){signature='';strokes=[];pointer=null;current=null;ctx.clearRect(0,0,canvas.width,canvas.height);$id('signHint').hidden=false}
 function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
 function render(){
  const locked=!!record||sending;
  for(const el of [person,area,position,check])el.disabled=locked;
  $id('signatureArea').hidden=!check.checked&&!record;
  canvas.style.pointerEvents=locked?'none':'';
  $id('clearSignature').disabled=locked;
  button.disabled=sending||!!record?.sent||(!record&&(!check.checked||!signature));
  button.textContent=t(record?.sent?'sentAlready':sending?'sending':record?'retry':'instructionSend');
  $id('downloadCopy').hidden=!record;$id('newRecord').hidden=!record;$id('newRecord').disabled=sending;
  $id('ackReceipt').hidden=!record;
  if(record){text('ackReceiptLabel',t(record.sent?'instructionComplete':'instructionDraft'));text('ackReceiptTime',t('instructionAckTime')+': '+formatDate(record.payload.created_at))}
  if(last)showMessage(msg,t(last),lastKind);
 }
 check.onchange=()=>{if(!check.checked)clear();render()};
 canvas.onpointerdown=e=>{
  if(record||sending||!check.checked||pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(pointer);current=[point(e)];strokes.push(current);$id('signHint').hidden=true;
 };
 canvas.onpointermove=e=>{if(e.pointerId!==pointer||!current)return;e.preventDefault();current.push(point(e));redraw()};
 function stop(e){
  if(e.pointerId!==pointer)return;
  pointer=null;current=null;
  const meaningful=strokes.some(path=>path.length>1&&path.some((p,i)=>i>0&&Math.hypot(p.x-path[0].x,p.y-path[0].y)>5));
  signature=meaningful?canvas.toDataURL('image/png'):'';
  $id('signHint').hidden=meaningful;render()
 }
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
 $id('clearSignature').onclick=()=>{if(record||sending)return;clear();render()};
 function save(){try{trace.write(recordKey,record)}catch(_){/* Record retained in current page when local storage quota is exceeded. */}}
 form.onsubmit=async e=>{
  e.preventDefault();if(sending||record?.sent)return;
  if(!record){
   const name=person.value.trim(),department=area.value,role=position.value.trim();
   if(!name||!department){notice('requiredFields');return}
   if(!check.checked){notice('ackLocked');return}
   if(!signature){notice('signRequired');return}
   const now=new Date().toISOString(),body='Предприятие: Hyundai Trans Kazakhstan (учебный проект)\nСотрудник: '+name+'\nПодразделение: '+areaName(department,'ru')+'\nДолжность: '+(role||'Не указано')+'\nДата и время ознакомления (Алматы): '+formatDate(now,'ru')+'\nЯзык инструктажа: '+(language==='kk'?'Қазақша':'Русский')+'\n\nПодтверждение: '+t('ackStatement','ru')+(language==='kk'?'\n'+t('ackStatement','kk'):'')+'\n\nТестирование не проводилось; это отдельная отметка ознакомления.';
   record={id:randomId(),area:department,position:role,payload:{kind:'instruction',worker_name:name,department:areaName(department,'ru'),created_at:now,acknowledged:true,language,body,signature}};
   save()
  }
  const url=mailUrl();if(!url){notice('formConfig','error');render();return}
  sending=true;notice('');render();
  try{
   const state=await submitReport(url,record.id,record.payload);
   if(state==='sent'){record.sent=true;save();notice('instructionSent','success')}
   else notice(state==='quota'?'sendQuota':state==='config'||state==='invalid'?'formConfig':'formSendError','error');
  }catch(_){notice('formSendError','error')}
  finally{sending=false;render()}
 };
 $id('downloadCopy').onclick=()=>{
  if(!record)return;
  const p=record.payload,preview=window.QA_PREVIEW===true,status=preview?'Демонстрационный отчёт: письмо не отправлено':record.sent?'Отправлено':'Отправка не подтверждена';
  const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>QAUIPSIZ — ознакомление</title><style>body{max-width:800px;margin:30px auto;padding:18px;font:16px/1.6 system-ui}pre{white-space:pre-wrap;font:inherit}img{max-width:100%;width:500px;border:1px solid #dce6e3}</style><h1>QAUIPSIZ — подтверждение ознакомления</h1><pre>'+escapeHtml(p.body)+'</pre><h2>Подпись сотрудника</h2><img alt="Подпись" src="'+p.signature+'"><p>'+status+'</p></html>';
  downloadFile(html,'QAUIPSIZ_instruction_'+record.id.slice(0,8)+'.html','text/html;charset=utf-8')
 };
 $id('newRecord').onclick=()=>{if(sending||!confirm(t('resetConfirm')))return;sessionStorage.removeItem('qa_'+recordKey);location.reload()};
 const video=$id('instructionVideo'),dialog=$id('videoDialog');
 $id('openVideo').onclick=()=>{$id('videoError').hidden=true;if(!video.getAttribute('src')){video.src='instruction.mp4';video.load()}dialog.showModal()};
 $id('closeVideo').onclick=()=>dialog.close();video.addEventListener('error',()=>$id('videoError').hidden=false);dialog.addEventListener('close',()=>{video.pause();try{video.currentTime=0}catch{}});
 fillAreas(area);const old=trace.read('employee');
 if(old){person.value=old.name||'';area.value=old.departmentCode||'';position.value=old.position||''}
 if(record){person.value=record.payload.worker_name;area.value=record.area;position.value=record.position;check.checked=true;signature=record.payload.signature;const img=new Image();img.onload=()=>{ctx.drawImage(img,0,0,canvas.width,canvas.height);$id('signHint').hidden=true};img.src=signature}
 guide();render();
 document.addEventListener('qa:language',()=>{const current=area.value;fillAreas(area);area.value=current;guide();render()});
});

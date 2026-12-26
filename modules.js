'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 if(activeTest())return;
 const kind=document.body.dataset.page,form=$id('moduleForm'),area=$id('area'),person=$id('person'),send=$id('submitReport'),message=$id('reportMessage'),reset=$id('newRecord'),download=$id('downloadCopy');
 const key='module_'+kind,identity=trace.read('employee');
 let record=trace.read(key),shift=trace.read('current_shift'),answers={},photo='',photoBusy=false,busy=false,photoVersion=0,last='';
 if(record?.sent)last='formSent';else if(record)last='sendingLocked';
 fillAreas(area);
 if(identity){person.value=identity.name||'';area.value=identity.departmentCode||''}
 const msg=(key,style='warning')=>{last=key;showMessage(message,key?t(key):'',style)};
 function validIdentity(){if(!person.value.trim()||!area.value){msg('requiredFields');return false}return true}
 function meta(name,code,iso){return 'Предприятие: Hyundai Trans Kazakhstan (учебный проект)\nСотрудник: '+name+'\nПодразделение: '+areaName(code,'ru')+'\nДата: '+formatDate(iso,'ru')+' (Алматы)'}
 function base(now){return {kind,worker_name:person.value.trim(),department:areaName(area.value,'ru'),created_at:now,body:''}}
 function minutesBetween(a,b){return Math.max(0,Math.floor((new Date(b).getTime()-new Date(a).getTime())/60000))}
 function humanDuration(n,lang=language){return Math.floor(n/60)+' '+t('hours',lang)+' '+n%60+' '+t('minutes',lang)}
 function lockState(){
  const locked=!!record||busy||(kind==='time'&&!!shift?.start);
  person.disabled=area.disabled=locked;
  form.querySelectorAll('textarea, #location, #category, #risk, #noPhoto, #photoInput, .check-item input').forEach(el=>el.disabled=!!record||busy);
  if($id('removePhoto'))$id('removePhoto').disabled=!!record||busy;
  if($id('startShift'))$id('startShift').disabled=!!shift?.start||!!record;
  if($id('endShift'))$id('endShift').disabled=!shift?.start||!!shift?.end||!!record;
  reset.disabled=busy;reset.hidden=!record;
  download.hidden=!record;
  send.disabled=busy||photoBusy||!!record?.sent||(kind==='time'&&!shift?.end);
  send.textContent=t(record?.sent?'sentAlready':busy?'sending':record?'retry':({time:'sendShift',checklist:'sendChecklist',hazard:'sendHazard'}[kind]));
 }
 function renderPhoto(){
  if(!$id('photoPreview'))return;
  $id('photoPreview').hidden=!photo;
  if(photo)$id('photoImg').src=photo;else $id('photoImg').removeAttribute('src');
  $id('photoMessage').textContent=photoBusy?t('photoLoading'):'';
 }
 function renderShift(){
  if(kind!=='time')return;
  const active=!!shift?.start,finished=!!shift?.end;
  text('shiftStatus',t(finished?'shiftFinished':active?'shiftActive':'shiftNotStarted'));
  text('startedAt',active?formatDate(shift.start):'—');
  text('endedAt',finished?formatDate(shift.end):'—');
  text('durationDisplay',active?humanDuration(minutesBetween(shift.start,shift.end||new Date().toISOString())):'—');
  $id('shiftMessage').hidden=!finished;
  if(finished){$id('shiftMessage').textContent=t('shiftReady');$id('shiftMessage').className='notice success'}
 }
 function updateCounts(){
  if(kind!=='checklist')return;
  const total=area.value?checklistItems(area.value).length:0,values=Object.values(answers);
  text('checkCount',values.length+' / '+total);text('issueCount',values.filter(v=>v==='no').length);
  $id('checkFill').style.width=(total?values.length/total*100:0)+'%';
 }
 function renderCheck(){
  if(kind!=='checklist')return;
  const root=$id('checkItems');root.replaceChildren();$id('checkFields').hidden=!area.value;
  if(area.value)checklistItems(area.value).forEach((q,i)=>{
    const field=document.createElement('fieldset');field.className='check-item';
    const legend=document.createElement('legend');legend.textContent=(i+1)+'. '+pair(q);field.append(legend);
    const options=document.createElement('div');options.className='check-options';
    for(const v of ['yes','no','na']){
     const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
     input.type='radio';input.name='check_'+i;input.value=v;input.checked=answers[i]===v;input.disabled=!!record;
     label.dataset.value=v;span.textContent=t(v);label.append(input,span);options.append(label);
     input.onchange=()=>{answers[i]=v;updateCounts()};
    }
    field.append(options);root.append(field)
   });
   updateCounts();
 }
 if(kind==='hazard'){selectOptions($id('category'),QA_CATEGORIES,'chooseCategory');selectOptions($id('risk'),QA_RISKS,'chooseRisk')}
 if(kind==='time'){
  if(shift){person.value=shift.name;area.value=shift.area}
  $id('startShift').onclick=()=>{
    if(shift||!validIdentity())return;shift={name:person.value.trim(),area:area.value,start:new Date().toISOString(),end:null};
    trace.write('current_shift',shift);msg('');renderShift();lockState()
  };
  $id('endShift').onclick=()=>{
    if(!shift?.start||shift.end)return;
    shift.end=new Date(Math.max(Date.now(),Date.parse(shift.start))).toISOString();trace.write('current_shift',shift);renderShift();lockState()
  };
  setInterval(renderShift,15000);
 }
 if(kind==='checklist')area.onchange=()=>{answers={};renderCheck();msg('')};
 if($id('photoInput')){
  $id('photoInput').onchange=async()=>{
   const file=$id('photoInput').files[0];if(!file)return;
   const version=++photoVersion;photoBusy=true;photo='';renderPhoto();lockState();
   try{
    if(file.size>25000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('format');
    const url=URL.createObjectURL(file);
    try{
     const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});
     const canvas=document.createElement('canvas'),ratio=Math.min(1,1100/Math.max(img.width,img.height));
     canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
     const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
     let jpg=canvas.toDataURL('image/jpeg',.78);
     if(jpg.length>540000)jpg=canvas.toDataURL('image/jpeg',.52);
     if(jpg.length>540000)throw Error('size');
     if(version===photoVersion)photo=jpg;
    }finally{URL.revokeObjectURL(url)}
   }catch(e){if(version===photoVersion)msg('photoError')}
   finally{if(version===photoVersion){photoBusy=false;renderPhoto();lockState()}}
  };
  $id('removePhoto').onclick=()=>{photoVersion++;photo='';photoBusy=false;$id('photoInput').value='';renderPhoto();lockState()};
 }
 function restore(){
  if(!record)return;
  const p=record.payload;person.value=p.worker_name;area.value=record.area;
  if(kind==='checklist'){answers=record.answers||{};$id('comment').value=record.comment||'';photo=p.photo||''}
  if(kind==='hazard'){$id('location').value=p.location||'';$id('category').value=record.category;$id('risk').value=record.risk;$id('description').value=p.description||'';$id('noPhoto').checked=!!record.noPhoto;photo=p.photo||''}
 }
 function createRecord(){
  if(!validIdentity())return null;
  const now=new Date().toISOString(),p=base(now);
  const draft={id:randomId(),area:area.value,payload:p};
  p.body=meta(p.worker_name,area.value,now);
  if(kind==='time'){
   if(!shift?.end)return null;
   p.start=shift.start;p.end=shift.end;
   p.body+='\nНачало смены: '+formatDate(p.start,'ru')+'\nОкончание смены: '+formatDate(p.end,'ru')+'\nПродолжительность: '+humanDuration(minutesBetween(p.start,p.end),'ru')+'\nВремя зафиксировано устройством сотрудника.';
  }else if(kind==='checklist'){
   const qs=checklistItems(area.value);if(qs.some((_,i)=>!answers[i])){msg('checkAll');return null}
   const comment=$id('comment').value.trim();if(Object.values(answers).includes('no')&&!comment){msg('checkCommentRequired');return null}
   p.body+='\n\nРЕЗУЛЬТАТЫ ПРОВЕРКИ\n'+qs.map((q,i)=>(i+1)+'. '+pair(q,'ru')+' — '+t(answers[i],'ru')).join('\n')+'\n\nНарушений: '+Object.values(answers).filter(v=>v==='no').length+'\nКомментарий: '+(comment||'—');
   draft.answers={...answers};draft.comment=comment;if(photo)p.photo=photo;
  }else{
   p.location=$id('location').value.trim();p.category=pair(QA_CATEGORIES[$id('category').value],'ru');p.risk=pair(QA_RISKS[$id('risk').value],'ru');p.description=$id('description').value.trim();
   if(!p.location||!p.category||!p.risk||!p.description){msg('requiredFields');return null}
   if(!photo&&!$id('noPhoto').checked){msg('hazardPhotoRequired');return null}
   p.body+='\nМесто: '+p.location+'\nКатегория: '+p.category+'\nСрочность: '+p.risk+'\nОписание: '+p.description+'\nФото: '+(photo?'приложено':'съёмка небезопасна или запрещена');
   draft.category=$id('category').value;draft.risk=$id('risk').value;draft.noPhoto=$id('noPhoto').checked;if(photo)p.photo=photo;
  }
  return draft;
 }
 function saveRecord(){try{trace.write(key,record)}catch(e){console.warn('Draft kept in current tab only')}}
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||photoBusy||record?.sent)return;
  if(!record){record=createRecord();if(!record)return;saveRecord()}
  const url=mailUrl();if(!url){msg('formConfig','error');lockState();return}
  busy=true;msg('');lockState();
  try{
   const state=await submitReport(url,record.id,record.payload);
   if(state==='sent'){record.sent=true;saveRecord();msg('formSent','success');if(kind==='hazard'){rememberHazard(record.id);await renderHazards(true)}}
   else msg(state==='quota'?'sendQuota':state==='config'||state==='invalid'?'formConfig':'formSendError','error')
  }catch(_){msg('formSendError','error')}
  finally{busy=false;lockState()}
 };
 reset.onclick=()=>{
  if(busy||!confirm(t('resetConfirm')))return;
  sessionStorage.removeItem('qa_'+key);
  if(kind==='time')sessionStorage.removeItem('qa_current_shift');
  location.reload();
 };
 download.onclick=()=>{
  if(!record)return;
  const p=record.payload;const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>QAUIPSIZ — отчёт</title><style>body{font:16px/1.5 system-ui;max-width:800px;margin:30px auto;padding:18px}pre{white-space:pre-wrap;font:inherit}img{max-width:100%}</style><h1>QAUIPSIZ</h1><pre>'+escapeHtml(p.body)+'</pre><p>Код: '+record.id+'</p>'+(p.photo?'<img alt="Фото" src="'+p.photo+'">':'')+'<p>Статус: '+(record.sent?'отправлено':'не подтверждена отправка')+'</p></html>';
  downloadFile(html,'QAUIPSIZ_'+kind+'_'+record.id.slice(0,8)+'.html','text/html;charset=utf-8')
 };
 function hazardIds(){try{return JSON.parse(localStorage.getItem('qa_hazard_ids')||'[]').filter(x=>/^[a-f0-9]{32}$/.test(x.id)).slice(0,30)}catch{return []}}
 function rememberHazard(id){const ids=hazardIds();if(!ids.some(v=>v.id===id)){ids.unshift({id,date:new Date().toISOString()});try{localStorage.setItem('qa_hazard_ids',JSON.stringify(ids.slice(0,30)))}catch{}}}
 let states={},statusBusy=false;
 async function renderHazards(refresh=false){
  if(kind!=='hazard')return;
  const list=$id('hazardList'),ids=hazardIds();
  list.replaceChildren();
  if(!ids.length){const empty=document.createElement('p');empty.className='muted small';empty.textContent=t('noHazards');list.append(empty)}
  for(const entry of ids){
   const card=document.createElement('div');card.className='hazard-entry';
   const title=document.createElement('strong');title.textContent=t('reportCode')+': '+entry.id;
   const date=document.createElement('p');date.textContent=formatDate(entry.date);date.className='muted small';
   const status=document.createElement('span');status.className='status-pill '+(states[entry.id]==='resolved'?'':'neutral');status.textContent=t(({new:'statusNew',review:'statusReview',resolved:'statusResolved'})[states[entry.id]]||'statusUnknown');
   card.append(title,date,status);list.append(card)
  }
  if(refresh&&!statusBusy){
   const url=mailUrl();if(!url||!ids.length)return;
   statusBusy=true;$id('refreshStatus').disabled=true;
   // Query in small batches; callback returns only the status, not report contents.
   try{for(let i=0;i<ids.length;i+=5)await Promise.all(ids.slice(i,i+5).map(async v=>{states[v.id]=await getHazardState(url,v.id)}))}
   finally{statusBusy=false;$id('refreshStatus').disabled=false;renderHazards(false)}
  }
 }
 if(kind==='hazard')$id('refreshStatus').onclick=()=>renderHazards(true);
 function languageRender(){
  const val=area.value;fillAreas(area);area.value=val;
  if(kind==='hazard'){selectOptions($id('category'),QA_CATEGORIES,'chooseCategory');selectOptions($id('risk'),QA_RISKS,'chooseRisk');renderHazards(false)}
  renderCheck();renderShift();renderPhoto();lockState();
  if(last)showMessage(message,t(last),record?.sent?'success':'warning');
 }
 restore();languageRender();document.addEventListener('qa:language',languageRender);
 if(kind==='hazard'){if(record?.sent)rememberHazard(record.id);renderHazards(true)}
});

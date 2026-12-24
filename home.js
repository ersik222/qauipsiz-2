'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 const video=$id('instructionVideo');
 function renderGuide(){const root=$id('instructionSections');root.replaceChildren();QA_DATA.instructions[language].forEach(([title,...paragraphs],idx)=>{const sec=document.createElement('section');sec.className='instruction-section';const h=document.createElement('h3');h.textContent=(idx+1)+'. '+title;sec.append(h);for(const para of paragraphs){const p=document.createElement('p');p.textContent=para;sec.append(p)}root.append(sec)})}
 $id('openGuide').onclick=()=>{renderGuide();$id('guideDialog').showModal()};
 $id('openVideo').onclick=()=>{$id('videoError').hidden=true;if(!video.getAttribute('src')){video.src='instruction.mp4';video.load()}$id('videoDialog').showModal()};
 video.addEventListener('error',()=>{$id('videoError').hidden=false});
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$id(b.dataset.close).close());
 ['videoDialog','guideDialog'].forEach(id=>{const dlg=$id(id);dlg.addEventListener('click',ev=>{if(ev.target===dlg){const {left,right,top,bottom}=dlg.getBoundingClientRect();if(ev.clientX<left||ev.clientX>right||ev.clientY<top||ev.clientY>bottom)dlg.close()}})});
 $id('videoDialog').addEventListener('close',()=>{video.pause();try{video.currentTime=0}catch{}});
 let old=trace.read('employee');if(old){$id('workerName').value=old.name||'';$id('department').value=old.department||'';$id('position').value=old.position||''}
 $id('employeeForm').onsubmit=ev=>{ev.preventDefault();const name=$id('workerName').value.trim();if(!name){showMessage($id('formError'),t('errorMissingName'));$id('workerName').focus();return};trace.clear();trace.write('employee',{name,department:$id('department').value.trim(),position:$id('position').value.trim()});trace.write('attempt',{answers:new Array(QA_DATA.questions.length).fill(null),current:0});location.href='test.html'};
 $id('workerName').addEventListener('input',()=>{$id('formError').hidden=true});
 document.addEventListener('qa:language',()=>{renderGuide();if(!$id('formError').hidden)showMessage($id('formError'),t('errorMissingName'))});
});

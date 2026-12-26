'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 if(activeTest())return;
 const area=$id('department'),person=$id('workerName'),position=$id('position');
 fillAreas(area);const old=trace.read('employee');
 if(old){person.value=old.name||'';area.value=old.departmentCode||'';position.value=old.position||''}
 $id('employeeForm').onsubmit=e=>{
  e.preventDefault();const name=person.value.trim();if(!name||!area.value){showMessage($id('formError'),t('requiredFields'));return}
  const code=area.value;trace.clear();trace.write('employee',{name,department:areaName(code,'ru'),departmentCode:code,position:position.value.trim()});
  trace.write('attempt',{answers:new Array(QA_DATA.questions.length).fill(null),current:0,active:true});
  location.href='test.html';
 };
 document.addEventListener('qa:language',()=>{const current=area.value;fillAreas(area);area.value=current});
});

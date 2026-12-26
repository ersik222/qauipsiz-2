'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 const employee=trace.read('employee'),questions=QA_DATA.questions,n=questions.length;
 if(!employee?.name){$id('noEmployee').hidden=false;return}
 if(trace.read('result')){location.replace('result.html');return}

 let session=trace.read('attempt',{answers:Array(n).fill(null),current:0});
 let answers=Array.isArray(session.answers)&&session.answers.length===n?session.answers.map((v,i)=>Number.isInteger(v)&&v>=0&&v<questions[i].ru.answers.length?v:null):Array(n).fill(null);
 let current=Number.isInteger(session.current)?Math.max(0,Math.min(n-1,session.current)):0;
 let warn=false;
 function persist(){trace.write('attempt',{answers,current,active:true})}
 function render(){
  text('employeeName',employee.name);
  text('questionTag',language==='kk'?(current+1)+' / '+n+' '+t('question'):t('question')+' '+(current+1)+' '+t('of')+' '+n);
  const q=questions[current][language];text('question',q.question);
  const root=$id('answers');root.replaceChildren();
  root.setAttribute('aria-label',q.question);
  q.answers.forEach((a,i)=>{const b=document.createElement('button');b.type='button';b.className='answer';b.setAttribute('aria-pressed',String(i===answers[current]));const letter=document.createElement('span');letter.className='answer-letter';letter.textContent=String.fromCharCode(65+i);const label=document.createElement('span');label.className='answer-label';label.textContent=a;const check=document.createElement('span');check.className='answer-indicator';check.setAttribute('aria-hidden','true');b.append(letter,label,check);b.onclick=()=>{answers[current]=i;warn=false;persist();render();root.children[i]?.focus({preventScroll:true})};root.append(b)});
  const map=$id('questionMap');map.replaceChildren();
  for(let i=0;i<n;i++){const b=document.createElement('button');b.type='button';b.className='map-btn'+(answers[i]!==null?' answered':'')+(current===i?' current':'');b.textContent=i+1;b.setAttribute('aria-label',t('question')+' '+(i+1)+(answers[i]!==null?', '+t('done'):', '+t('notDone')));if(current===i)b.setAttribute('aria-current','step');b.onclick=()=>{current=i;warn=false;persist();render();map.children[i]?.focus({preventScroll:true})};map.append(b)}
  const count=answers.filter(v=>v!==null).length;text('answeredCount',count+' / '+n);$id('progressFill').style.width=(count/n*100)+'%';$id('progress').setAttribute('aria-valuenow',count);$id('progress').setAttribute('aria-label',t('answered'));
  $id('previous').disabled=current===0;$id('next').hidden=current===n-1;$id('finish').hidden=current!==n-1 && count!==n;
  if(count===n)$id('next').hidden=true;
  showMessage($id('testMessage'),warn?t('answerAll')+' '+(n-count):'');
 }
 $id('previous').onclick=()=>{if(current>0){current--;warn=false;persist();render()}};
 $id('next').onclick=()=>{if(current<n-1){current++;warn=false;persist();render()}};
 $id('finish').onclick=()=>{if(answers.some(v=>v===null)){warn=true;current=answers.indexOf(null);persist();render();return}
  const score=answers.reduce((s,v,i)=>s+(v===questions[i].correct?1:0),0);
  trace.write('result',{employee,answers,score,total:n,percent:Math.round(score/n*100),language,completedAt:new Date().toISOString(),sent:false});
  location.href='result.html'
 };
 persist();$id('testView').hidden=false;render();document.addEventListener('qa:language',render)
});

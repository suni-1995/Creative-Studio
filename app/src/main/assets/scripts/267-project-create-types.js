
(function(){
const creative=['advanced','fanwork'];
const labels=['작품','2차 창작'];
const prior=window.newProject;
window.newProject=async function(p){
 const obj=typeof p==='string'?decodeObj(p):p;
 const r=await prior.apply(this,arguments);
 const card=document.getElementById('modalCard');
 if(!card||!card.querySelector('#pname'))return r;
 card.querySelector('#pname').closest('.stack')?.classList.add('projectCreateCompact');
 const existing=obj?.id&&(db.projects||[]).some(x=>x.id===obj.id);
 const sel=card.querySelector('#ptype');
 if(sel){const selected=sel.value;[...sel.options].filter(o=>!creative.includes(o.value)).forEach(o=>o.remove());if(!sel.querySelector('option[value="advanced"]'))sel.add(new Option('작품','advanced'),0);for(const o of sel.options)o.textContent=o.value==='advanced'?'작품':'2차 창작';sel.value=selected==='fanwork'?'fanwork':'advanced';sel.dataset.selected=sel.value;sel.dispatchEvent(new Event('change',{bubbles:true}));syncAppSelect(sel);}
 if(sel&&!existing){
   const group=document.createElement('select');
   group.id='projectCreateTypeGroup';
   group.add(new Option('창작 프로젝트','creative'));
   [...sel.options].filter(o=>!creative.includes(o.value)).forEach(o=>group.add(new Option(o.textContent,o.value)));
   const choices=document.createElement('div');choices.className='projectCreateTypeChoices';
   creative.forEach((key,i)=>{const l=document.createElement('label');const c=document.createElement('input');c.type='checkbox';c.value=key;l.append(c,document.createTextNode(labels[i]));choices.append(l);c.onchange=()=>{if(!c.checked){c.checked=true;return}sel.value=key;refresh();};});
   const checks=[...choices.querySelectorAll('input')];let last=creative.includes(sel.value)?sel.value:'advanced';
   group.value=creative.includes(sel.value)?'creative':sel.value;
   function refresh(){const isCreative=group.value==='creative';choices.classList.toggle('hidden',!isCreative);if(isCreative){if(creative.includes(sel.value))last=sel.value;sel.value=last;}else sel.value=group.value;checks.forEach(c=>c.checked=c.value===sel.value);sel.dispatchEvent(new Event('change',{bubbles:true}));syncAppSelect(group);}
   sel.before(group);syncAppSelect(group);group.nextElementSibling.after(choices);
   group.onchange=refresh;
   sel.classList.add('projectCreateHidden');
   const hideOld=()=>{if(sel.nextElementSibling?.classList.contains('appSelectButton'))sel.nextElementSibling.classList.add('projectCreateHidden');};
   refresh();hideOld();setTimeout(hideOld,150);
 }
 const cover=card.querySelector('.projectCoverPicker');
 if(cover&&!existing){cover.classList.add('projectCreateDirectCover');const old=cover.querySelector('#pcover');if(old){old.classList.add('projectCreateHidden');if(old.nextElementSibling?.classList.contains('appSelectButton'))old.nextElementSibling.classList.add('projectCreateHidden');}for(const el of cover.children){if(el.classList.contains('meta')&&el.textContent.trim()==='프로젝트 대표 이미지')el.classList.add('projectCreateHidden');}}
 const privacy=card.querySelector('.projectPrivacyBox');
 if(privacy&&!privacy.querySelector('#pLockHint')){
   const lock=privacy.querySelector('#pLockEnabled')?.closest('label'),secret=privacy.querySelector('#pSecretMode')?.closest('label');
   if(lock&&secret){
     const a=document.createElement('section'),b=document.createElement('section');a.className=b.className='projectCreatePrivacySection';
     const head=document.createElement('div');head.className='projectCreatePrivacyHead';
     const btn=document.createElement('button');btn.type='button';btn.textContent='힌트 설정';
     const hint=document.createElement('input');hint.id='pLockHint';hint.placeholder='비밀번호 힌트 (선택)';hint.maxLength=200;hint.value=obj?.lockHint||'';hint.classList.add('hidden');
     btn.onclick=()=>{hint.classList.toggle('hidden');if(!hint.classList.contains('hidden'))hint.focus();};
     const children=[...privacy.children],i=children.indexOf(secret);
     privacy.append(a,b);head.append(lock,btn);a.append(head,...children.slice(1,i),hint);b.append(...children.slice(i));
   }
 }
 return r;
};
})();

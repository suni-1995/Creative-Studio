/* Creative Studio 2: standalone notes. */
(function(){
'use strict';
const host=document.getElementById('studioStandaloneMemo');
if(!host)return;
const key='standaloneMemos',archive='memoLegacyProjects';
function ensure(d){if(!Array.isArray(d[key]))d[key]=[];if(!Array.isArray(d[archive]))d[archive]=[];return d;}
function migrate(d){
 ensure(d);
 const old=(d.projects||[]).filter(p=>p.projectType==='memo'),ids=new Set(old.map(p=>p.id));
 const owners=new Map(d[archive].map(p=>[p.id,p]));
 for(const p of old)if(!owners.has(p.id)){d[archive].push({...p});owners.set(p.id,p);}
 function convert(m){const item={...m,legacyProjectId:m.project,legacyTitle:m.title||'',text:[m.title,m.text].filter(Boolean).join('\n')};delete item.project;delete item.title;return item;}
 const seen=new Set(d[key].map(m=>m.id));
 for(const m of(d.quickMemos||[]))if(ids.has(m.project)&&!seen.has(m.id)){d[key].push(convert(m));seen.add(m.id);}
 for(const t of(d.trash||[]))if(t.kind==='quickMemos'&&owners.has(t.data?.project)){t.data=convert(t.data);t.kind=key;}
 if(old.length){d.quickMemos=(d.quickMemos||[]).filter(m=>!ids.has(m.project));d.projects=d.projects.filter(p=>!ids.has(p.id));}
 return d;
}
const previousNormalize=normalize;normalize=function(d){return migrate(previousNormalize(d));};
const previousPersist=persist;persist=function(){migrate(db);return previousPersist.apply(this,arguments);};
function owner(m){return (db[archive]||[]).find(p=>p.id===m.legacyProjectId);}
function hiddenMemo(m){const p=owner(m);return !!(p&&(p.lockEnabled||p.secretMode));}
async function authorize(m){const p=owner(m);return !p?.lockEnabled||!!(await window.requestStandaloneMemoPin?.(p));}
window.standaloneMemoTrashTitle=m=>hiddenMemo(m)?'잠긴 메모':String(m.text||'메모').replace(/\s+/g,' ').slice(0,80);
const oldCollect=window.collectBackupFileIds;
if(typeof oldCollect==='function')window.collectBackupFileIds=function(){const ids=new Set(oldCollect.apply(this,arguments));for(const p of(db[archive]||[]))for(const id of[p.coverImageId,p.specialCoverImageId])if(id)ids.add(id);return [...ids];};
host.innerHTML='<div class="standaloneMemoHeader"><h2>메모</h2><input id="standaloneMemoSearch" type="search" placeholder="메모 검색..." aria-label="메모 검색"></div><div id="standaloneMemoList"></div><div class="standaloneMemoComposer"><textarea id="standaloneMemoInput" rows="2" placeholder="간단한 메모를 작성하세요..." aria-label="메모 내용"></textarea><button type="button" class="primary" id="standaloneMemoSave">저장</button></div>';
const list=host.querySelector('#standaloneMemoList'),search=host.querySelector('#standaloneMemoSearch'),input=host.querySelector('#standaloneMemoInput');
function makeCard(m){
 const card=document.createElement('article');card.className='standaloneMemoCard card';
 const content=document.createElement('button');content.type='button';content.className='standaloneMemoBody';content.textContent=hiddenMemo(m)?'🔒 잠긴 메모':m.text||'';content.onclick=()=>edit(m.id);
 const foot=document.createElement('div');foot.className='standaloneMemoFoot';
 const date=document.createElement('span');date.className='meta';date.textContent=fmt(m.created||m.updated);
 const menu=document.createElement('button');menu.type='button';menu.textContent='⋯';menu.setAttribute('aria-label','메모 수정 또는 삭제');menu.onclick=()=>edit(m.id);
 foot.append(date,menu);card.append(content,foot);return card;
}
function fit(){
 if(host.classList.contains('hidden'))return;
 const nav=document.getElementById('studioBottomNav'),vv=window.visualViewport;
 const inset=vv?Math.max(0,window.innerHeight-vv.height-vv.offsetTop):0;
 const composer=host.querySelector('.standaloneMemoComposer');
 host.style.setProperty('--memo-bottom',Math.ceil((nav?.getBoundingClientRect().height||64)+inset)+'px');
 host.style.setProperty('--memo-composer-height',Math.ceil(composer.getBoundingClientRect().height)+'px');
}
function render(){
 ensure(db);const q=search.value.trim().toLowerCase();
 const rows=[...db[key]].filter(m=>!q||(!hiddenMemo(m)&&String(m.text||'').toLowerCase().includes(q))).sort((a,b)=>(b.created||0)-(a.created||0));
 list.replaceChildren();
 if(!rows.length){const e=document.createElement('div');e.className='empty';e.textContent=q?'검색 결과가 없습니다.':'아직 작성한 메모가 없습니다.';list.append(e);}
 else{const cols=[document.createElement('div'),document.createElement('div')];cols.forEach(c=>c.className='standaloneMemoColumn');rows.forEach((m,i)=>cols[i%2].append(makeCard(m)));list.append(...cols);}
 requestAnimationFrame(fit);
}
window.renderStandaloneMemos=render;
function save(){
 const value=input.value.trim();if(!value)return;
 const now=Date.now(),item={id:uid(),text:value,created:now,updated:now};
 ensure(db);db[key].unshift(item);
 try{persist();}catch(e){db[key]=db[key].filter(m=>m!==item);alert('메모를 저장하지 못했습니다.');return;}
 input.value='';search.value='';render();window.scrollTo(0,0);
}
async function edit(id){
 const m=db[key].find(x=>x.id===id);if(!m||!(await authorize(m)))return;
 openModal('<div class="stack"><h2>메모 수정</h2><textarea id="standaloneMemoEdit" style="min-height:160px" aria-label="메모 내용">'+esc(m.text||'')+'</textarea><div class="right"><button type="button" class="danger" id="standaloneMemoDelete">삭제</button><button type="button" onclick="closeModal()">취소</button><button type="button" class="primary" id="standaloneMemoUpdate">저장</button></div></div>');
 document.getElementById('standaloneMemoUpdate').onclick=()=>{
   const value=document.getElementById('standaloneMemoEdit').value.trim();if(!value)return;
   const previous={text:m.text,updated:m.updated};m.text=value;m.updated=Date.now();
   try{persist();}catch(e){Object.assign(m,previous);alert('메모를 저장하지 못했습니다.');return;}
   closeModal();render();
 };
 document.getElementById('standaloneMemoDelete').onclick=()=>{
   if(!confirm('메모를 휴지통으로 이동하시겠습니까?'))return;
   const before=db[key],trashBefore=db.trash;
   db.trash=[{id:uid(),kind:key,data:{...m},deletedAt:Date.now()},...db.trash];db[key]=before.filter(x=>x.id!==id);
   try{persist();}catch(e){db[key]=before;db.trash=trashBefore;alert('메모를 삭제하지 못했습니다.');return;}
   closeModal();render();
 };
}
host.querySelector('#standaloneMemoSave').onclick=save;search.addEventListener('input',render);
window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
if(window.ResizeObserver)new ResizeObserver(fit).observe(host.querySelector('.standaloneMemoComposer'));
new MutationObserver(()=>{if(!host.classList.contains('hidden'))render();}).observe(host,{attributes:true,attributeFilter:['class']});
const previousRenderAll=renderAll;renderAll=function(){const result=previousRenderAll.apply(this,arguments);if(!host.classList.contains('hidden'))render();return result;};
const needsMigration=(db.projects||[]).some(p=>p.projectType==='memo');
migrate(db);if(needsMigration){persist();renderAll();}render();
})();
